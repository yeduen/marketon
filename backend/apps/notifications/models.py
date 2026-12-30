from django.conf import settings
from django.db import models


class Notification(models.Model):
    """회원 한 명에게 보여줄 소식. 나중에 주문이나 상품이 바뀌어도 그때 그대로 보이도록 문장을 저장함"""
    class Kind(models.TextChoices):
        RECEIVED = 'received', '새 주문'
        SHIPPED = 'shipped', '배송 시작'
        DELIVERED = 'delivered', '배송 완료'
        CANCELLED = 'cancelled', '취소'
        REFUND = 'refund', '환불'
        SETTLEMENT = 'settlement', '정산'
        MEMBER = 'member', '회원'
        INQUIRY = 'inquiry', '문의'
        REVIEW = 'review', '후기'
        QUESTION = 'question', '상품 문의'

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='notifications')
    kind = models.CharField(max_length=10, choices=Kind.choices)
    title = models.CharField(max_length=50)
    body = models.CharField(max_length=300, blank=True)
    # 누르면 열리는 화면의 주소
    link = models.CharField(max_length=200)
    is_read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-id']
        # 메뉴의 숫자를 자주 세므로 빨리 찾게 함
        indexes = [models.Index(fields=['user', 'is_read'])]
