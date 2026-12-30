from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models, transaction
from django.db.models import F, Q
from django.db.models.signals import post_delete
from django.dispatch import receiver

from apps.orders.models import Order, OrderItem


class Review(models.Model):
    """배송받은 구매자의 후기와 판매자의 답글. 산 상품 한 줄마다 하나"""
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='reviews')
    product = models.ForeignKey('products.Product', on_delete=models.CASCADE, related_name='reviews')
    order_item = models.OneToOneField(OrderItem, on_delete=models.CASCADE, related_name='review')
    rating = models.PositiveSmallIntegerField(validators=[MinValueValidator(1), MaxValueValidator(5)])
    body = models.TextField()
    reply = models.TextField(blank=True)
    # 처음 답글을 단 때. 아직 없으면 null
    replied_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-id']


class ReviewPhoto(models.Model):
    review = models.ForeignKey(Review, on_delete=models.CASCADE, related_name='photos')
    image = models.ImageField(upload_to='reviews/%Y/%m/')

    class Meta:
        ordering = ['id']


@receiver(post_delete, sender=ReviewPhoto)
def delete_photo_file(instance, **kwargs):
    """후기나 상품을 지우거나 탈퇴해서 함께 없어질 때도 사진 파일까지 지움"""
    storage, name = instance.image.storage, instance.image.name
    transaction.on_commit(lambda: storage.delete(name), robust=True)


def writable_items(user):
    """
    후기를 쓸 수 있는 산 상품. 자기 상품을 산 것은 뺌.
    나쁜 후기만 빠지지 않도록, 받은 뒤에 환불한 상품도 쓸 수 있음
    """
    return (OrderItem.objects.filter(order__buyer=user, review=None, product__isnull=False)
            .filter(Q(order__status=Order.Status.DELIVERED) | Q(order__delivered_at__isnull=False))
            .exclude(order__seller=F('order__buyer')))
