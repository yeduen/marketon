from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models


class CartItem(models.Model):
    """회원의 장바구니에 담긴 상품 하나"""
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='cart_items')
    product = models.ForeignKey('products.Product', on_delete=models.CASCADE, related_name='+')
    quantity = models.PositiveIntegerField(validators=[MinValueValidator(1), MaxValueValidator(999)])
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['id']
        constraints = [models.UniqueConstraint(fields=['user', 'product'], name='one_cart_item_per_product')]

    @property
    def total_price(self):
        return self.product.price * self.quantity

    @property
    def problem(self):
        """지금 주문할 수 없는 이유. 주문할 수 있으면 빈 문자열"""
        if not self.product.is_active:
            return '판매가 끝난 상품입니다.'
        if self.product.stock == 0:
            return '품절된 상품입니다.'
        if self.product.stock < self.quantity:
            return f'재고가 {self.product.stock}개뿐입니다. 수량을 줄여주세요.'
        return ''
