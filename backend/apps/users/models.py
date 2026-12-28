from django.contrib.auth.models import AbstractUser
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
    
    # Override email field to make it unique
    email = models.EmailField(unique=True)
    
    # Custom manager or methods can be added here
    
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
