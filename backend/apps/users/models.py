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
    
    # 구매자에게 보여주는 판매자 소개. 사진은 profile_image를 씀
    shop_name = models.CharField(max_length=30, blank=True, null=True, unique=True, verbose_name="상점 이름")
    shop_region = models.CharField(max_length=30, blank=True, verbose_name="지역", help_text="예: 전남 나주시")
    shop_intro = models.TextField(max_length=500, blank=True, verbose_name="소개")
    
    # 탈퇴한 때. 거래 기록이 누구의 것인지 이어지도록 행은 남기고 개인정보만 지움 (withdrawal.py)
    withdrawn_at = models.DateTimeField(blank=True, null=True, editable=False, verbose_name="탈퇴한 때")
    
    # Override email field to make it unique
    email = models.EmailField(unique=True)
    
    @property
    def shop_label(self):
        """구매자에게 보이는 이름. 로그인 아이디는 보여주지 않음"""
        if self.withdrawn_at:
            return '탈퇴한 판매자'
        return self.shop_name or ('마켓온' if self.is_staff else '이름을 정하지 않은 판매자')
    
    @property
    def masked_name(self):
        """후기와 상품 문의를 쓴 사람. 로그인할 때 쓰는 아이디라 앞의 두 글자만 보여줌"""
        return self.username[:2] + '***'
    
    @property
    def shop(self):
        """상품마다 함께 보여주는 판매자 정보"""
        return {'id': self.pk, 'name': self.shop_label, 'region': self.shop_region}
    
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


class Consent(models.Model):
    """약관·개인정보 동의 기록. 고치거나 지우지 않고 바뀔 때마다 새로 남기며, 종류마다 마지막 것이 지금 상태임"""
    class Kind(models.TextChoices):
        AGE = 'age', '만 14세 이상'
        TERMS = 'terms', '이용약관'
        PRIVACY = 'privacy', '개인정보 수집·이용'
        MARKETING = 'marketing', '광고 수신'
        SHARING = 'sharing', '판매자에게 배송 정보 제공'

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='consents')
    kind = models.CharField(max_length=10, choices=Kind.choices)
    # 그때 본 약관의 시행일
    version = models.CharField(max_length=10)
    agreed = models.BooleanField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['id']


class PhoneVerification(models.Model):
    """문자로 보낸 인증번호. 번호 자체는 저장하지 않고 해시만 저장하며, 하루가 지나면 지움"""
    phone = models.CharField(max_length=15, db_index=True)
    code_hash = models.CharField(max_length=64)
    attempts = models.PositiveSmallIntegerField(default=0)
    used = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
