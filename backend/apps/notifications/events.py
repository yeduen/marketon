"""무슨 일이 있을 때 누구에게 뭐라고 알릴지. 일을 한 본인에게는 알리지 않음"""
import logging
from datetime import timedelta

from django.contrib.auth import get_user_model
from django.db import transaction
from django.utils import timezone

from .models import Notification

logger = logging.getLogger(__name__)

Kind = Notification.Kind
KEEP = timedelta(days=90)


def notify(users, kind, title, body, link, actor):
    """알림을 남기지 못해도 주문이나 환불은 그대로 진행되게 함"""
    users = {user for user in users if user is not None and user != actor}
    if not users:
        return
    try:
        with transaction.atomic():
            Notification.objects.filter(user__in=users, created_at__lt=timezone.now() - KEEP).delete()
            Notification.objects.bulk_create([
                Notification(user=user, kind=kind, title=title, body=body[:300], link=link) for user in users])
    except Exception:
        logger.exception('알림을 남기지 못함: %s', title)


def admins():
    return get_user_model().objects.filter(is_staff=True, is_active=True)


def describe(order):
    """감자 외 2개"""
    items = list(order.items.all())
    if not items:
        return order.order_number
    name = items[0].name[:80]
    return f'{name} 외 {len(items) - 1}개' if len(items) > 1 else name


def tell_buyer(order, kind, title, body, actor):
    notify([order.buyer], kind, title, body, f'/my/orders?order={order.order_number}', actor)


def tell_seller(order, kind, title, body, actor):
    notify([order.seller], kind, title, body, f'/seller/orders?order={order.order_number}', actor)


def orders_placed(payment):
    for order in payment.orders.select_related('buyer', 'seller').prefetch_related('items'):
        tell_seller(order, Kind.RECEIVED, '새 주문이 들어왔습니다',
                    f'{describe(order)} · {int(order.total_price):,}원', order.buyer)


def order_moved(order, actor):
    """판매자가 다음 단계로 넘김. 준비를 시작한 것까지는 알리지 않음"""
    if order.status == order.Status.SHIPPED:
        tracking = f'{order.get_courier_display()} {order.tracking_number}'.strip()
        tell_buyer(order, Kind.SHIPPED, '상품을 보냈습니다', f'{describe(order)} · {tracking}', actor)
    elif order.status == order.Status.DELIVERED:
        tell_buyer(order, Kind.DELIVERED, '배송이 끝났습니다',
                   f'{describe(order)} · 문제가 있으면 주문 내역에서 환불을 신청할 수 있습니다.', actor)


def order_cancelled(order, actor):
    title = '주문이 취소되었습니다'
    refund = ' · 결제한 금액은 모두 환불됩니다.' if order.payment_id else ''
    tell_buyer(order, Kind.CANCELLED, title, describe(order) + refund, actor)
    tell_seller(order, Kind.CANCELLED, title, describe(order), actor)


def refund_requested(order, actor):
    tell_seller(order, Kind.REFUND, '환불 신청이 들어왔습니다',
                f'{describe(order)} · {order.refund_request.get_reason_display()}', actor)


def refund_opposed(order, actor):
    """거절은 관리자만 할 수 있으므로 관리자에게 알림"""
    notify(admins(), Kind.REFUND, '판매자가 환불에 반대했습니다', f'{describe(order)} · 확인하고 결정해주세요.',
           f'/seller/orders?order={order.order_number}', actor)


def refund_decided(order, actor, title, detail):
    for tell in (tell_buyer, tell_seller):
        tell(order, Kind.REFUND, title, f'{describe(order)} · {detail}', actor)


def refund_approved(order, actor):
    refund_decided(order, actor, '환불이 승인되었습니다', f'{order.refund_amount:,}원')


def refund_rejected(order, actor, reason):
    refund_decided(order, actor, '환불이 거절되었습니다', reason)


def paid_out(settlement, actor):
    notify([settlement.seller], Kind.SETTLEMENT, '정산금을 보냈습니다',
           f'{settlement.amount:,}원 · 주문 {settlement.order_count}건', '/seller/settlement', actor)


def seller_applied(user):
    notify(admins(), Kind.MEMBER, '판매자 신청이 들어왔습니다', user.username, '/admin/sellers', user)


def seller_approved(user, actor):
    notify([user], Kind.MEMBER, '판매자로 승인되었습니다',
           '이제 판매자 센터에서 상품을 등록할 수 있습니다.', '/seller', actor)


def inquiry_asked(inquiry):
    notify(admins(), Kind.INQUIRY, '새 문의가 들어왔습니다', inquiry.get_kind_display(), '/admin/inquiries', inquiry.user)


def inquiry_answered(inquiry, actor):
    notify([inquiry.user], Kind.INQUIRY, '문의에 답변했습니다', f'{inquiry.get_kind_display()} 문의', '/my/inquiries', actor)


def review_written(review):
    notify([review.product.created_by], Kind.REVIEW, '새 후기가 달렸습니다',
           f'{review.order_item.name[:80]} · 별점 {review.rating}점', '/seller/reviews', review.user)


def review_replied(review, actor):
    notify([review.user], Kind.REVIEW, '판매자가 후기에 답했습니다', review.order_item.name[:80], '/my/reviews', actor)


def review_removed(review, actor):
    """쓴 사람이 직접 지웠으면 알리지 않음"""
    notify([review.user], Kind.REVIEW, '관리자가 후기를 지웠습니다',
           f'{review.order_item.name[:80]} · 이유가 궁금하면 1:1 문의로 알려주세요.', '/my/inquiries', actor)


def question_asked(question):
    notify([question.product.created_by], Kind.QUESTION, '새 상품 문의가 들어왔습니다', question.product.name[:80],
           '/seller/questions', question.user)


def question_answered(question, actor):
    notify([question.user], Kind.QUESTION, '판매자가 상품 문의에 답했습니다', question.product.name[:80], '/my/questions', actor)


def question_removed(question, actor):
    """쓴 사람이 직접 지웠으면 알리지 않음"""
    notify([question.user], Kind.QUESTION, '관리자가 상품 문의를 지웠습니다',
           f'{question.product.name[:80]} · 이유가 궁금하면 1:1 문의로 알려주세요.', '/my/inquiries', actor)
