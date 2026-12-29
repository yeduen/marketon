"""배송이 시작된 뒤의 환불 신청을 받고 결정함"""
from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from apps.notifications import events
from apps.orders.models import Order
from apps.payments.services import refund

from .models import RefundPhoto, RefundRequest

ALREADY_DECIDED = '이미 처리된 신청입니다. 새로고침해주세요.'


@transaction.atomic
def request_refund(order, reason, detail, photos):
    # 정산과 동시에 일어나도 둘 중 하나만 되도록, 주문에 표시부터 함
    if not Order.objects.filter(
            pk=order.pk, status__in=Order.REFUNDABLE, settlement=None, refund_open=False,
            refund_request=None).update(refund_open=True):
        raise ValidationError({'detail': '지금은 환불을 신청할 수 없는 주문입니다.'})
    created = RefundRequest.objects.create(order=order, reason=reason, detail=detail)
    for image in photos:
        RefundPhoto.objects.create(request=created, image=image)
    events.refund_requested(created.order, order.buyer)


def decide(order, user, status, **fields):
    """동시에 두 번 눌러도 먼저 온 결정만 남김"""
    if not RefundRequest.objects.filter(order=order, status=RefundRequest.Status.REQUESTED).update(
            status=status, decided_by=user, decided_at=timezone.now(), **fields):
        raise ValidationError({'detail': ALREADY_DECIDED})


def approve(order, user, amount):
    """amount만큼 돌려줌. 전액이면 주문도 끝내고, 일부면 남은 금액만 정산되게 함"""
    if amount > order.total_price:
        raise ValidationError({'amount': f'{int(order.total_price):,}원까지 환불할 수 있습니다.'})
    with transaction.atomic():
        decide(order, user, RefundRequest.Status.APPROVED)
        fields = {'refund_open': False, 'refund_amount': amount, 'commission': order.commission_after(amount)}
        if amount == order.total_price:
            fields['status'] = Order.Status.CANCELLED
        Order.objects.filter(pk=order.pk).update(**fields, updated_at=timezone.now())
    order.refresh_from_db()
    refund(order)
    events.refund_approved(order, user)


@transaction.atomic
def reject(order, user, reason):
    decide(order, user, RefundRequest.Status.REJECTED, decision_reason=reason)
    Order.objects.filter(pk=order.pk).update(refund_open=False, updated_at=timezone.now())
    events.refund_rejected(order, user, reason)


def object_to(order, user, opinion):
    if not RefundRequest.objects.filter(
            order=order, status=RefundRequest.Status.REQUESTED).update(opinion=opinion):
        raise ValidationError({'detail': ALREADY_DECIDED})
    events.refund_opposed(order, user)
