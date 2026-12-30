from django.conf import settings
from django.db import models

MAX_WISHES = 300


class Wish(models.Model):
    """회원이 하트를 누른 상품"""
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='wishes')
    product = models.ForeignKey('products.Product', on_delete=models.CASCADE, related_name='wishes')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-id']
        constraints = [models.UniqueConstraint(fields=['user', 'product'], name='one_wish_per_product')]
