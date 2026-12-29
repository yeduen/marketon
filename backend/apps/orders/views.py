from django.db import transaction
from django.db.models import F, Q
from django.utils import translation
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from apps.products.models import Product

from .models import Order, OrderItem
from .serializers import OrderCreateSerializer, OrderSerializer, OrderStatusSerializer

CART_CHANGED = '장바구니나 가격이 바뀌었습니다. 내용을 다시 확인해주세요.'


class OrderPagination(PageNumberPagination):
    page_size = 20


@transaction.atomic
def place_orders(user, expected_total, shipping):
    """장바구니를 판매자별 주문으로 바꾸고 재고를 줄임. 하나라도 안 되면 모두 되돌림"""
    items = list(user.cart_items.select_related('product'))
    if not items:
        raise ValidationError({'detail': '장바구니가 비어 있습니다.'})
    for item in items:
        if item.problem:
            raise ValidationError({'detail': f'{item.product.name}: {item.problem}'})
    if sum(item.total_price for item in items) != expected_total:
        raise ValidationError({'detail': CART_CHANGED})

    # 주문 버튼이 두 번 눌려도 장바구니를 먼저 비운 쪽만 주문됨
    deleted, _ = user.cart_items.filter(pk__in=[item.pk for item in items]).delete()
    if deleted != len(items):
        raise ValidationError({'detail': CART_CHANGED})

    by_seller = {}
    for item in items:
        # 다른 사람이 먼저 사 갔을 수 있으므로, 재고가 남아 있을 때만 줄임
        if not Product.objects.filter(
                pk=item.product_id, is_active=True, stock__gte=item.quantity,
        ).update(stock=F('stock') - item.quantity):
            raise ValidationError({'detail': f'{item.product.name}: 방금 재고가 부족해졌습니다.'})
        by_seller.setdefault(item.product.created_by_id, []).append(item)

    orders = []
    for seller_id, seller_items in by_seller.items():
        order = Order.objects.create(
            buyer=user, seller_id=seller_id,
            total_price=sum(item.total_price for item in seller_items), **shipping)
        OrderItem.objects.bulk_create([
            OrderItem(order=order, product=item.product, name=item.product.name,
                      price=item.product.price, quantity=item.quantity)
            for item in seller_items])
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
        if user.is_staff:
            return orders
        if self.action == 'received':
            return orders.filter(seller=user)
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

    def change_status(self, order, new_status):
        # 그 사이 다른 사람이 먼저 바꿨으면 덮어쓰지 않음
        order.status, old_status = new_status, order.status
        if not Order.objects.filter(pk=order.pk, status=old_status).update(status=new_status):
            raise ValidationError({'detail': '그 사이 주문 상태가 바뀌었습니다. 새로고침해주세요.'})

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
        """판매자가 다음 단계로 넘김. 건너뛰거나 되돌릴 수 없음"""
        order = self.get_object()
        if not order.is_handled_by(request.user):
            raise PermissionDenied('판매자와 관리자만 바꿀 수 있습니다.')
        serializer = OrderStatusSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        if serializer.validated_data['status'] != Order.NEXT_STATUS.get(order.status):
            raise ValidationError({'detail': f'지금은 바꿀 수 없는 단계입니다. ({order.get_status_display()})'})
        self.change_status(order, Order.Status(serializer.validated_data['status']))
        return Response(self.get_serializer(order).data)
