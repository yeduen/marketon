"""결제와 주문이 어긋나지 않게 묶음"""
import logging

from django.db import transaction
from django.db.models import Q
from django.utils import timezone
from rest_framework import status
from rest_framework.exceptions import APIException, ValidationError

from apps.notifications import events
from apps.orders.models import Order
from apps.orders.services import place_orders, undo_orders

from . import toss
from .models import Payment

logger = logging.getLogger(__name__)

# 목록을 열 때 한꺼번에 다시 확인할 개수. 화면이 너무 늦게 열리지 않게 함
RETRY_LIMIT = 3


class PaymentUnclear(APIException):
    status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    default_detail = '결제 결과를 아직 확인하지 못했습니다. 다시 결제하지 말고 잠시 후 다시 확인해주세요.'


def confirm_payment(payment, payment_key):
    """
    카드 인증을 마친 결제를 승인함. 여러 번 불러도 한 번만 결제되고 한 번만 주문됨.
    승인한 뒤에 재고가 없으면 곤란하므로 주문부터 만들고, 거절되면 되돌림
    """
    with transaction.atomic():
        first_try = bool(Payment.objects.filter(pk=payment.pk, status=Payment.Status.READY).update(
            status=Payment.Status.CONFIRMING, payment_key=payment_key, updated_at=timezone.now()))
        if first_try:
            place_orders(payment)
    payment.refresh_from_db()
    if payment.status == Payment.Status.FAILED:
        raise ValidationError({'detail': '승인되지 않은 결제입니다. 다시 결제해주세요.'})
    if payment.status == Payment.Status.CONFIRMING:
        settle(payment, first_try)


def settle(payment, first_try=False):
    """승인 결과를 받아 주문을 확정하거나 되돌림. 결과를 모르면 그대로 두고 PaymentUnclear"""
    confirming = Payment.objects.filter(pk=payment.pk, status=Payment.Status.CONFIRMING)
    try:
        data = toss.confirm(payment, first_try)
    except toss.NoAnswer:
        raise PaymentUnclear
    except toss.Refused as refused:
        with transaction.atomic():
            if confirming.update(status=Payment.Status.FAILED, shipping={}, updated_at=timezone.now()):
                undo_orders(payment)
        reason = refused.message if refused.code.startswith('REJECT') else ''
        raise ValidationError({'detail': reason or '결제가 승인되지 않았습니다. 다시 결제해주세요.'})
    receipt_url = (data.get('receipt') or {}).get('url') or ''
    # 동시에 두 번 확인해도 한 번만 알림
    if confirming.update(
        status=Payment.Status.DONE, shipping={}, updated_at=timezone.now(), method=(data.get('method') or '')[:20],
        receipt_url=receipt_url if receipt_url.startswith('https://') and len(receipt_url) <= 500 else ''):
        events.orders_placed(payment)


def refund(order):
    """
    이 주문에서 돌려주기로 한 금액만 돌려줌. 실패해도 취소나 환불 결정은 그대로 두고 나중에 다시 시도함.
    답을 못 받았으면 같은 번호로 다시 요청해야 두 번 환불되지 않고, 거절됐으면 새 번호라야 다시 처리됨
    """
    try:
        toss.cancel(order.payment, order.refund_amount, f'refund-{order.order_number}-{order.refund_refusals}')
    except toss.NoAnswer:
        return False
    except toss.Refused as refused:
        logger.error('환불하지 못한 주문 %s: %s', order.order_number, refused.code)
        order.refund_refusals += 1
        order.save(update_fields=['refund_refusals', 'updated_at'])
        return True
    order.refunded_at = timezone.now()
    order.save(update_fields=['refunded_at', 'updated_at'])
    return True


def settle_pending(user):
    """이 회원과 관련된, 결과를 받지 못했던 결제와 환불을 다시 확인함"""
    payments = Payment.objects.filter(status=Payment.Status.CONFIRMING)
    orders = Order.objects.select_related('payment').filter(
        refund_amount__gt=0, payment__status=Payment.Status.DONE, refunded_at=None)
    if not user.is_staff:
        payments = payments.filter(Q(buyer=user) | Q(orders__seller=user)).distinct()
        orders = orders.filter(Q(buyer=user) | Q(seller=user))
    for payment in payments[:RETRY_LIMIT]:
        try:
            settle(payment)
        except PaymentUnclear:
            return
        except ValidationError:
            pass
    # 거절이 적은 것부터 해서, 계속 거절되는 환불이 다른 환불을 막지 않게 함
    for order in orders.order_by('refund_refusals', 'id')[:RETRY_LIMIT]:
        if not refund(order):
            return
