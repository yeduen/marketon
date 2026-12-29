import secrets

from django.conf import settings
from django.db import models


def make_order_id():
    """토스페이먼츠에 보내는 결제 번호. 남이 짐작할 수 없게 함"""
    return secrets.token_urlsafe(24)


class Payment(models.Model):
    """장바구니 한 번에 대한 결제. 판매자가 여럿이면 주문 여러 개를 함께 결제함"""
    class Status(models.TextChoices):
        READY = 'ready', '결제 전'
        # 주문을 만들고 승인을 요청했지만 결과를 아직 모름
        CONFIRMING = 'confirming', '승인 확인 중'
        DONE = 'done', '결제 완료'
        FAILED = 'failed', '결제 실패'

    order_id = models.CharField(max_length=64, unique=True, default=make_order_id, editable=False)
    buyer = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name='payments')
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.READY)
    amount = models.PositiveIntegerField()
    # 결제하는 동안만 보관하는 받는 사람 정보. 주문에 옮겨 적은 뒤 비움
    shipping = models.JSONField(default=dict, blank=True)
    payment_key = models.CharField(max_length=200, blank=True)
    method = models.CharField(max_length=20, blank=True)
    receipt_url = models.URLField(max_length=500, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-id']

    def __str__(self):
        return self.order_id
