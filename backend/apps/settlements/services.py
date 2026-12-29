"""어느 주문을 얼마나 정산할지 계산하고, 보낸 것을 기록함"""
from django.db import transaction
from rest_framework.exceptions import ValidationError

from apps.notifications import events
from apps.orders.models import Order

from . import rules
from .models import PayoutAccount, Settlement

STAGES = ('progress', 'confirming', 'held', 'ready')


def payable_date(order):
    return rules.payable_on(order.delivered_at.astimezone(rules.SEOUL).date())


def stage_of(order):
    if order.status != Order.Status.DELIVERED:
        return 'progress'
    if order.payout_held or order.refund_open:
        return 'held'
    return 'ready' if payable_date(order) <= rules.today() else 'confirming'


def unsettled_orders():
    """돈을 받았고 아직 정산하지 않은 주문. 결제 기능이 생기기 전의 주문은 받은 돈이 없어 빠짐"""
    return (Order.objects.filter(payment__status='done', settlement=None)
            .exclude(status=Order.Status.CANCELLED).order_by('id'))


def add_up(orders):
    """환불한 금액은 상품값에서 빼고, 모자라면 배송비에서 뺌"""
    shipping = sum(min(order.shipping_fee, int(order.total_price) - order.refund_amount) for order in orders)
    items = sum(int(order.total_price) - order.refund_amount for order in orders) - shipping
    commission = sum(order.commission for order in orders)
    return {
        'count': len(orders), 'items_total': items, 'shipping_total': shipping,
        'commission': commission, 'amount': items + shipping - commission}


def group_by_stage(orders):
    groups = {stage: [] for stage in STAGES}
    for order in orders:
        groups[stage_of(order)].append(order)
    return groups


def usable_account(seller):
    """계좌가 없거나 번호를 풀 수 없으면 None"""
    account = PayoutAccount.objects.filter(seller=seller).first()
    return account if account and account.number else None


@transaction.atomic
def pay_out(seller, expected_amount, admin):
    """정산할 수 있는 주문을 모두 보낸 것으로 기록함. 관리자가 본 금액과 다르면 기록하지 않음"""
    account = usable_account(seller)
    if account is None:
        raise ValidationError({'detail': '판매자가 아직 정산 계좌를 등록하지 않았습니다.'})
    orders = group_by_stage(unsettled_orders().filter(seller=seller))['ready']
    total = add_up(orders)
    if not orders or total['amount'] != expected_amount:
        raise ValidationError({'detail': '그 사이 정산할 금액이 바뀌었습니다. 새로고침해서 다시 확인해주세요.'})
    settlement = Settlement.objects.create(
        seller=seller, order_count=total.pop('count'), **total, created_by=admin,
        bank=account.bank, holder=account.holder, number_last4=account.number[-4:])
    # 동시에 두 번 누르거나 그 사이 보류했으면 모두 되돌림
    updated = Order.objects.filter(
        pk__in=[order.pk for order in orders], settlement=None, payout_held=False,
        refund_open=False).update(settlement=settlement)
    if updated != len(orders):
        raise ValidationError({'detail': '그 사이 정산할 주문이 바뀌었습니다. 새로고침해서 다시 확인해주세요.'})
    events.paid_out(settlement, admin)
    return settlement
