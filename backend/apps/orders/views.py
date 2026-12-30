from django.db import transaction
from django.db.models import Count
from django.utils import timezone, translation
from rest_framework import mixins, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from apps.notifications import events
from apps.payments.services import refund, settle_pending
from apps.products.models import Product
from apps.questions.models import Question

from .models import Order
from .serializers import OrderSerializer, OrderStatusSerializer, TrackingSerializer
from .services import restore_stock


class OrderPagination(PageNumberPagination):
    page_size = 20


class OrderViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    """
    주문. 목록은 내가 산 것, received는 나에게 들어온 것(관리자는 전체).
    상세는 산 사람, 판 사람, 관리자만 볼 수 있음
    """
    serializer_class = OrderSerializer
    permission_classes = [IsAuthenticated]
    pagination_class = OrderPagination

    def get_queryset(self):
        user = self.request.user
        orders = (Order.objects.visible_to(user).select_related('seller', 'payment', 'refund_request')
                  .prefetch_related('items__review', 'refund_request__photos'))
        if self.action in ('list', 'mine', 'received', 'summary'):
            wanted = self.request.query_params.get('status')
            if wanted in Order.Status.values:
                orders = orders.filter(status=wanted)
            elif wanted == 'refund':
                orders = orders.filter(refund_open=True)
            number = self.request.query_params.get('order')
            if number:
                orders = orders.filter(order_number=number)
            if self.action in ('list', 'mine'):
                return orders.filter(buyer=user)
            return orders if user.is_staff else orders.filter(seller=user)
        return orders

    def list(self, request, *args, **kwargs):
        settle_pending(request.user)
        return super().list(request, *args, **kwargs)

    @action(detail=False)
    def received(self, request):
        return self.list(request)

    def count_by_status(self):
        settle_pending(self.request.user)
        counts = dict.fromkeys(Order.Status.values, 0)
        counts.update(self.get_queryset().order_by().values_list('status').annotate(Count('id')))
        return {**counts, 'refund': self.get_queryset().filter(refund_open=True).count()}

    @action(detail=False)
    def mine(self, request):
        """마이페이지 첫 화면에 보여줄, 내가 산 주문의 단계별 수"""
        return Response(self.count_by_status())

    @action(detail=False)
    def summary(self, request):
        """판매자 센터 첫 화면에 보여줄 할 일. 관리자는 전체"""
        counts = self.count_by_status()
        products = Product.objects.filter(is_active=True, stock=0)
        if not request.user.is_staff:
            products = products.filter(created_by=request.user)
        questions = Question.objects.received_by(request.user).waiting()
        return Response({**counts, 'sold_out': products.count(), 'questions': questions.count()})

    def change_status(self, order, new_status, **fields):
        # 그 사이 다른 사람이 먼저 바꿨으면 덮어쓰지 않음
        order.status, old_status = new_status, order.status
        if not Order.objects.filter(pk=order.pk, status=old_status).update(status=new_status, **fields):
            raise ValidationError({'detail': '그 사이 주문 상태가 바뀌었습니다. 새로고침해주세요.'})
        for name, value in fields.items():
            setattr(order, name, value)

    def read_tracking(self):
        serializer = TrackingSerializer(data=self.request.data)
        with translation.override('ko'):
            serializer.is_valid(raise_exception=True)
        return serializer.validated_data

    @action(detail=True, methods=['post'])
    def cancel(self, request, pk=None):
        order = self.get_object()
        if not order.can_be_cancelled_by(request.user):
            raise ValidationError({'detail': f'지금은 취소할 수 없습니다. ({order.get_status_display()})'})
        with transaction.atomic():
            self.change_status(
                order, Order.Status.CANCELLED, refund_amount=int(order.total_price) if order.payment else 0)
            restore_stock(order)
        if order.payment:
            refund(order)
        events.order_cancelled(order, request.user)
        return Response(self.get_serializer(order).data)

    @action(detail=True, methods=['post'], url_path='status')
    def set_status(self, request, pk=None):
        """판매자가 다음 단계로 넘김. 건너뛰거나 되돌릴 수 없고, 보낼 때는 택배 정보도 함께 받음"""
        order = self.get_object()
        if not order.is_handled_by(request.user):
            raise PermissionDenied('판매자와 관리자만 바꿀 수 있습니다.')
        serializer = OrderStatusSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        if serializer.validated_data['status'] != Order.NEXT_STATUS.get(order.status):
            raise ValidationError({'detail': f'지금은 바꿀 수 없는 단계입니다. ({order.get_status_display()})'})
        new_status = Order.Status(serializer.validated_data['status'])
        fields = {}
        if new_status == Order.Status.SHIPPED:
            fields = self.read_tracking()
        elif new_status == Order.Status.DELIVERED:
            fields = {'delivered_at': timezone.now()}
        self.change_status(order, new_status, **fields)
        events.order_moved(order, request.user)
        return Response(self.get_serializer(order).data)

    @action(detail=True, methods=['post'])
    def tracking(self, request, pk=None):
        """잘못 적은 택배 정보를 배송 중에 고침"""
        order = self.get_object()
        if not order.is_handled_by(request.user):
            raise PermissionDenied('판매자와 관리자만 바꿀 수 있습니다.')
        if order.status != Order.Status.SHIPPED:
            raise ValidationError({'detail': f'배송 중일 때만 고칠 수 있습니다. ({order.get_status_display()})'})
        self.change_status(order, Order.Status.SHIPPED, **self.read_tracking())
        return Response(self.get_serializer(order).data)
