"""장바구니를 주문으로 바꾸고 되돌리는 일"""
from django.db import transaction
from django.db.models import F
from rest_framework.exceptions import ValidationError

from apps.carts.models import CartItem, split_by_seller
from apps.products.models import Product
from apps.settlements.rules import commission_for

from .models import Order, OrderItem

CART_CHANGED = '장바구니나 가격, 배송비가 바뀌었습니다. 내용을 다시 확인해주세요.'


def check_cart(user, expected_total):
    """지금 장바구니를 expected_total에 주문할 수 있는지 보고, 담긴 상품을 돌려줌"""
    items = list(user.cart_items.select_related('product__created_by'))
    if not items:
        raise ValidationError({'detail': '장바구니가 비어 있습니다.'})
    for item in items:
        if item.problem:
            raise ValidationError({'detail': f'{item.product.name}: {item.problem}'})
    if sum(group.total_price for group in split_by_seller(items)) != expected_total:
        raise ValidationError({'detail': CART_CHANGED})
    return items


@transaction.atomic
def place_orders(payment):
    """장바구니를 판매자별 주문으로 바꾸고 재고를 줄임. 하나라도 안 되면 모두 되돌림"""
    user = payment.buyer
    items = check_cart(user, payment.amount)

    # 동시에 두 번 요청해도 장바구니를 먼저 비운 쪽만 주문됨
    deleted, _ = user.cart_items.filter(pk__in=[item.pk for item in items]).delete()
    if deleted != len(items):
        raise ValidationError({'detail': CART_CHANGED})

    # 상품 순서를 맞춰야, 같은 상품들을 동시에 주문해도 서로 기다리다 실패하지 않음
    for item in sorted(items, key=lambda item: item.product_id):
        # 다른 사람이 먼저 사 갔을 수 있으므로, 재고가 남아 있을 때만 줄임
        if not Product.objects.filter(
                pk=item.product_id, is_active=True, stock__gte=item.quantity,
        ).update(stock=F('stock') - item.quantity):
            raise ValidationError({'detail': f'{item.product.name}: 방금 재고가 부족해졌습니다.'})

    for group in split_by_seller(items):
        order = Order.objects.create(
            buyer=user, seller=group.seller, payment=payment,
            shipping_fee=group.shipping_fee, total_price=group.total_price,
            commission=commission_for(group.items_price), **payment.shipping)
        OrderItem.objects.bulk_create([
            OrderItem(order=order, product=item.product, name=item.product.name,
                      price=item.product.price, quantity=item.quantity)
            for item in group.items])


def restore_stock(*orders):
    items = [item for order in orders for item in order.items.all() if item.product_id]
    for item in sorted(items, key=lambda item: item.product_id):
        Product.objects.filter(pk=item.product_id).update(stock=F('stock') + item.quantity)


@transaction.atomic
def undo_orders(payment):
    """결제되지 않은 주문을 없던 일로 하고 장바구니를 되살림"""
    orders = payment.orders.prefetch_related('items')
    restore_stock(*orders)
    for order in orders:
        for item in order.items.all():
            if payment.buyer and item.product_id:
                # 그 사이 같은 상품을 다시 담았으면 새로 담은 수량을 따름
                CartItem.objects.get_or_create(
                    user=payment.buyer, product_id=item.product_id, defaults={'quantity': item.quantity})
        order.delete()
