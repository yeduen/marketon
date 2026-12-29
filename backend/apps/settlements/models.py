import base64
import hashlib

from cryptography.fernet import Fernet, InvalidToken
from django.conf import settings
from django.db import models


def cipher():
    # SECRET_KEY를 바꾸면 저장된 계좌를 풀 수 없으므로 판매자가 다시 입력해야 함
    return Fernet(base64.urlsafe_b64encode(hashlib.sha256(f'payout-account:{settings.SECRET_KEY}'.encode()).digest()))


def mask(last4):
    return f'••••{last4}'


class PayoutAccount(models.Model):
    """판매자가 정산금을 받을 계좌. 번호는 암호화해서 저장함"""
    seller = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='payout_account')
    bank = models.CharField(max_length=20)
    holder = models.CharField(max_length=50)
    encrypted_number = models.TextField()
    updated_at = models.DateTimeField(auto_now=True)

    @property
    def number(self):
        """풀 수 없으면 빈 문자열"""
        try:
            return cipher().decrypt(self.encrypted_number.encode()).decode()
        except InvalidToken:
            return ''

    @number.setter
    def number(self, value):
        self.encrypted_number = cipher().encrypt(value.encode()).decode()


class Settlement(models.Model):
    """관리자가 판매자에게 정산금을 보낸 기록. 어느 계좌로 보냈는지 그때 그대로 적어 둠"""
    seller = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name='settlements')
    order_count = models.PositiveIntegerField()
    items_total = models.PositiveBigIntegerField()
    shipping_total = models.PositiveBigIntegerField()
    commission = models.PositiveBigIntegerField()
    amount = models.PositiveBigIntegerField()
    bank = models.CharField(max_length=20)
    holder = models.CharField(max_length=50)
    number_last4 = models.CharField(max_length=4)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name='+')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-id']
