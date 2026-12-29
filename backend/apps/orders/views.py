from django.db import transaction
from django.db.models import Count, F, Q
from django.utils import translation
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from apps.carts.models import split_by_seller
from apps.products.models import Product

from .models import Order, OrderItem
from .serializers import OrderCreateSerializer, OrderSerializer, OrderStatusSerializer, TrackingSerializer

CART_CHANGED = '장바구니나 가격, 배송비가 바뀌었습니다. 내용을 다시 확인해주세요.'


class OrderPagination(PageNumberPagination):
    page_size = 20


@transaction.atomic
def place_orders(user, expected_total, shipping):
    """장바구니를 판매자별 주문으로 바꾸고 재고를 줄임. 하나라도 안 되면 모두 되돌림"""
    items = list(user.cart_items.select_related('product__created_by'))
    if not items:
        raise ValidationError({'detail': '장바구니가 비어 있습니다.'})
    for item in items:
        if item.problem:
            raise ValidationError({'detail': f'{item.product.name}: {item.problem}'})
    sellers = split_by_seller(items)
    if sum(group.total_price for group in sellers) != expected_total:
        raise ValidationError({'detail': CART_CHANGED})

    # 주문 버튼이 두 번 눌려도 장바구니를 먼저 비운 쪽만 주문됨
    deleted, _ = user.cart_items.filter(pk__in=[item.pk for item in items]).delete()
    if deleted != len(items):
        raise ValidationError({'detail': CART_CHANGED})

    for item in items:
        # 다른 사람이 먼저 사 갔을 수 있으므로, 재고가 남아 있을 때만 줄임
        if not Product.objects.filter(
                pk=item.product_id, is_active=True, stock__gte=item.quantity,
        ).update(stock=F('stock') - item.quantity):
            raise ValidationError({'detail': f'{item.product.name}: 방금 재고가 부족해졌습니다.'})

    orders = []
    for group in sellers:
        order = Order.objects.create(
            buyer=user, seller=group.seller,
            shipping_fee=group.shipping_fee, total_price=group.total_price, **shipping)
        OrderItem.objects.bulk_create([
            OrderItem(order=order, product=item.product, name=item.product.name,
                      price=item.product.price, quantity=item.quantity)
            for item in group.items])
        orders.append(order)
    return orders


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
        orders = Order.objects.select_related('seller').prefetch_related('items')
        if self.action == 'list':
            return orders.filter(buyer=user)
        if self.action in ('received', 'summary'):
            wanted = self.request.query_params.get('status')
            if wanted in Order.Status.values:
                orders = orders.filter(status=wanted)
            return orders if user.is_staff else orders.filter(seller=user)
        if user.is_staff:
            return orders
        return orders.filter(Q(buyer=user) | Q(seller=user))

    def create(self, request):
        serializer = OrderCreateSerializer(data=request.data)
        with translation.override('ko'):
            serializer.is_valid(raise_exception=True)
        shipping = dict(serializer.validated_data)
        orders = place_orders(request.user, shipping.pop('expected_total'), shipping)
        return Response(self.get_serializer(orders, many=True).data, status=status.HTTP_201_CREATED)

    @action(detail=False)
    def received(self, request):
        return self.list(request)

    @action(detail=False)
    def summary(self, request):
        """판매자 센터 첫 화면에 보여줄 할 일. 관리자는 전체"""
        counts = dict.fromkeys(Order.Status.values, 0)
        counts.update(self.get_queryset().order_by().values_list('status').annotate(Count('id')))
        products = Product.objects.filter(is_active=True, stock=0)
        if not request.user.is_staff:
            products = products.filter(created_by=request.user)
        return Response({**counts, 'sold_out': products.count()})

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
            self.change_status(order, Order.Status.CANCELLED)
            for item in order.items.all():
                Product.objects.filter(pk=item.product_id).update(stock=F('stock') + item.quantity)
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
        tracking = self.read_tracking() if new_status == Order.Status.SHIPPED else {}
        self.change_status(order, new_status, **tracking)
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
