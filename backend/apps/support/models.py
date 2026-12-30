from django.conf import settings
from django.db import models

# 답을 기다리는 문의를 한 사람이 이만큼까지만 남길 수 있음
MAX_WAITING = 10


class Inquiry(models.Model):
    """회원이 고객센터에 남긴 1:1 문의와 답변. 소비자 불만 기록이라 회원이나 주문이 없어져도 남김"""
    class Kind(models.TextChoices):
        ORDER = 'order', '주문·배송'
        REFUND = 'refund', '취소·환불'
        PAYMENT = 'payment', '결제'
        ACCOUNT = 'account', '회원 정보'
        SELLER = 'seller', '판매자 입점·정산'
        OTHER = 'other', '기타'

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name='inquiries')
    kind = models.CharField(max_length=10, choices=Kind.choices)
    order = models.ForeignKey('orders.Order', on_delete=models.SET_NULL, null=True, blank=True, related_name='+')
    body = models.TextField()
    answer = models.TextField(blank=True)
    # 처음 답변한 때. 답을 기다리는 중이면 null
    answered_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-id']
