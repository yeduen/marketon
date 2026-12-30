from django.conf import settings
from django.db import models

# 답을 기다리는 문의를 한 사람이 이만큼까지만 남길 수 있음
MAX_WAITING = 20


class QuestionQuerySet(models.QuerySet):
    def received_by(self, user):
        """내 상품에 달린 문의 (관리자는 전체)"""
        return self if user.is_staff else self.filter(product__created_by=user)

    def waiting(self):
        """판매자가 답해야 하는 것. 탈퇴한 판매자에게 남은 것은 답할 사람이 없음"""
        return self.filter(answered_at=None, product__created_by__is_active=True)


class Question(models.Model):
    """회원이 상품을 보고 판매자에게 묻는 것과 그 답변"""
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='questions')
    product = models.ForeignKey('products.Product', on_delete=models.CASCADE, related_name='questions')
    body = models.TextField()
    # 쓴 사람, 판매자, 관리자만 볼 수 있음
    is_secret = models.BooleanField(default=False)
    answer = models.TextField(blank=True)
    # 처음 답변한 때. 아직이면 null
    answered_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    objects = QuestionQuerySet.as_manager()

    class Meta:
        ordering = ['-id']

    def is_readable_by(self, user):
        return not self.is_secret or user.is_staff or user.id in (self.user_id, self.product.created_by_id)
