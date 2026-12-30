import secrets
from datetime import datetime
from zoneinfo import ZoneInfo

from django.conf import settings
from django.db import models


def make_order_number():
    """날짜와 임의 문자. 헷갈리는 글자(0/O, 1/I)는 뺌"""
    today = datetime.now(ZoneInfo('Asia/Seoul'))
    return f'{today:%Y%m%d}-' + ''.join(secrets.choice('23456789ABCDEFGHJKLMNPQRSTUVWXYZ') for _ in range(6))


class OrderQuerySet(models.QuerySet):
    def placed(self):
        """결제가 끝난 주문. 결제 기능이 생기기 전의 주문도 들어감"""
        return self.filter(models.Q(payment=None) | models.Q(payment__status='done'))

    def visible_to(self, user):
        """산 사람, 판 사람, 관리자가 볼 수 있는 주문"""
        orders = self.placed()
        return orders if user.is_staff else orders.filter(models.Q(buyer=user) | models.Q(seller=user))


class Order(models.Model):
    """
    주문. 보내는 사람이 다르면 따로 배송되므로 판매자마다 하나씩 만듦.
    회원이나 상품이 없어져도 기록은 남도록, 받는 사람과 상품 이름·가격을 주문할 때 그대로 적어 둠
    """
    class Status(models.TextChoices):
        RECEIVED = 'received', '주문 접수'
        PREPARING = 'preparing', '상품 준비 중'
        SHIPPED = 'shipped', '배송 중'
        DELIVERED = 'delivered', '배송 완료'
        CANCELLED = 'cancelled', '취소됨'

    class Courier(models.TextChoices):
        CJ = 'cj', 'CJ대한통운'
        EPOST = 'epost', '우체국택배'
        HANJIN = 'hanjin', '한진택배'
        LOTTE = 'lotte', '롯데택배'
        LOGEN = 'logen', '로젠택배'
        DIRECT = 'direct', '직접 배송'

    # 판매자가 누를 때마다 다음 단계로 넘어감
    NEXT_STATUS = {
        Status.RECEIVED: Status.PREPARING,
        Status.PREPARING: Status.SHIPPED,
        Status.SHIPPED: Status.DELIVERED,
    }
    # 보내기 전에는 취소하면 되므로, 보낸 뒤에만 환불을 신청함
    REFUNDABLE = (Status.SHIPPED, Status.DELIVERED)

    order_number = models.CharField(max_length=20, unique=True, default=make_order_number, editable=False)
    buyer = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name='orders')
    seller = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name='received_orders')
    # 결제 기능이 생기기 전의 주문에는 없음
    payment = models.ForeignKey('payments.Payment', on_delete=models.PROTECT, null=True, related_name='orders')
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.RECEIVED)
    # 주문할 때의 배송비. total_price에 이미 들어 있음
    shipping_fee = models.PositiveIntegerField(default=0)
    total_price = models.DecimalField(max_digits=14, decimal_places=2)
    recipient = models.CharField(max_length=50)
    phone = models.CharField(max_length=15)
    postal_code = models.CharField(max_length=5)
    address = models.CharField(max_length=200)
    address_detail = models.CharField(max_length=100, blank=True)
    memo = models.CharField(max_length=100, blank=True)
    courier = models.CharField(max_length=10, choices=Courier.choices, blank=True)
    # 직접 배송이면 비어 있음
    tracking_number = models.CharField(max_length=14, blank=True)
    # 주문할 때의 중개 수수료. 나중에 수수료율이 바뀌어도 이미 판 것은 그대로임
    commission = models.PositiveIntegerField(default=0)
    delivered_at = models.DateTimeField(null=True, blank=True)
    # 문제가 접수되어 관리자가 정산을 멈춘 주문
    payout_held = models.BooleanField(default=False)
    # 판매자에게 정산금을 보냈으면 그 기록
    settlement = models.ForeignKey(
        'settlements.Settlement', on_delete=models.PROTECT, null=True, blank=True, related_name='orders')
    # 환불 신청을 받아 확인하는 중. 결정될 때까지 정산하지 않음
    refund_open = models.BooleanField(default=False)
    # 돌려주기로 한 금액. 취소했으면 전액이고, 일부만 환불했으면 total_price보다 적음
    refund_amount = models.PositiveIntegerField(default=0)
    # 실제로 돌려준 때
    refunded_at = models.DateTimeField(null=True, blank=True)
    # 환불이 거절된 횟수. 다시 요청할 때 새 번호를 쓰기 위함
    refund_refusals = models.PositiveSmallIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    objects = OrderQuerySet.as_manager()

    class Meta:
        ordering = ['-id']

    def __str__(self):
        return self.order_number

    @property
    def refund_status(self):
        """돌려줄 돈이 없으면 None"""
        if not self.refund_amount:
            return None
        return 'done' if self.refunded_at else 'pending'

    def is_handled_by(self, user):
        return user.is_staff or self.seller_id == user.id

    def commission_after(self, refund_amount):
        """환불하고 남은 상품값만큼의 수수료. 상품값부터 돌려준 것으로 보고, 팔 때의 수수료율을 그대로 씀"""
        items = int(self.total_price) - self.shipping_fee
        return self.commission * max(items - refund_amount, 0) // items if items else 0

    def can_request_refund_by(self, user):
        """산 사람이 물건을 보낸 뒤부터 판매자에게 정산하기 전까지, 한 번만"""
        return (self.buyer_id == user.id and self.payment_id is not None and self.settlement_id is None
                and self.status in self.REFUNDABLE and getattr(self, 'refund_request', None) is None)

    def can_be_cancelled_by(self, user):
        """구매자는 판매자가 준비를 시작하기 전까지, 판매자와 관리자는 보내기 전까지"""
        if self.status == self.Status.RECEIVED:
            return self.buyer_id == user.id or self.is_handled_by(user)
        return self.status == self.Status.PREPARING and self.is_handled_by(user)


class OrderItem(models.Model):
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name='items')
    product = models.ForeignKey('products.Product', on_delete=models.SET_NULL, null=True, related_name='+')
    name = models.CharField(max_length=200)
    price = models.DecimalField(max_digits=10, decimal_places=2)
    quantity = models.PositiveIntegerField()

    class Meta:
        ordering = ['id']

    def can_be_reviewed_by(self, user):
        """apps.reviews의 writable_items와 같은 규칙"""
        order = self.order
        return (order.buyer_id == user.id and order.seller_id != user.id and self.product_id is not None
                and (order.status == Order.Status.DELIVERED or order.delivered_at is not None)
                and getattr(self, 'review', None) is None)
