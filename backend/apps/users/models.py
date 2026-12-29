from django.contrib.auth.models import AbstractUser
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models


class User(AbstractUser):
    """
    Custom User model extending AbstractUser
    """
    # Additional fields can be added here
    phone_number = models.CharField(max_length=15, blank=True, null=True, unique=True)
    postal_code = models.CharField(max_length=5, blank=True)
    address = models.CharField(max_length=200, blank=True)
    address_detail = models.CharField(max_length=100, blank=True)
    google_id = models.CharField(max_length=255, blank=True, null=True, unique=True)
    kakao_id = models.CharField(max_length=255, blank=True, null=True, unique=True)
    birth_date = models.DateField(blank=True, null=True)
    profile_image = models.ImageField(upload_to='profile_images/', blank=True, null=True)
    
    is_seller = models.BooleanField(
        default=False,
        verbose_name="입점 판매자",
        help_text="상품을 등록할 수 있는 회원. 관리자가 지정함"
    )
    seller_requested = models.BooleanField(
        default=False,
        verbose_name="판매자 신청",
        help_text="판매자로 가입하고 관리자 승인을 기다리는 회원"
    )
    
    # 판매자가 정하는 배송비. 주문이 판매자별로 나뉘므로 배송비도 판매자마다 한 번씩 받음
    shipping_fee = models.PositiveIntegerField(
        default=0, validators=[MaxValueValidator(100_000)], verbose_name="배송비", help_text="0이면 무료배송")
    free_shipping_over = models.PositiveIntegerField(
        blank=True, null=True, validators=[MinValueValidator(1), MaxValueValidator(100_000_000)],
        verbose_name="무료배송 기준 금액", help_text="상품 금액이 이 이상이면 무료배송. 비우면 항상 배송비를 받음")
    
    # Override email field to make it unique
    email = models.EmailField(unique=True)
    
    def shipping_fee_for(self, items_price):
        """이 판매자의 상품을 items_price만큼 살 때 내는 배송비"""
        if self.free_shipping_over is not None and items_price >= self.free_shipping_over:
            return 0
        return self.shipping_fee
    
    class Meta:
        db_table = 'users_user'
        verbose_name = 'User'
        verbose_name_plural = 'Users'
    
    def __str__(self):
        return self.username


class PhoneVerification(models.Model):
    """문자로 보낸 인증번호. 번호 자체는 저장하지 않고 해시만 저장하며, 하루가 지나면 지움"""
    phone = models.CharField(max_length=15, db_index=True)
    code_hash = models.CharField(max_length=64)
    attempts = models.PositiveSmallIntegerField(default=0)
    used = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
