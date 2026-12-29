import os

from django.conf import settings
from django.core.files.storage import FileSystemStorage
from django.db import models


class PrivateStorage(FileSystemStorage):
    """주소로 바로 열 수 없는 폴더. 볼 수 있는 사람인지 확인하는 화면을 거쳐야만 열림"""
    @property
    def base_location(self):
        return settings.PRIVATE_MEDIA_ROOT

    @property
    def location(self):
        return os.path.abspath(self.base_location)

    def url(self, name):
        raise ValueError('비공개 파일에는 주소가 없습니다.')


class RefundRequest(models.Model):
    """배송이 시작된 뒤의 환불 신청. 주문마다 한 번만 할 수 있음"""
    class Reason(models.TextChoices):
        DAMAGED = 'damaged', '상함·파손'
        WRONG = 'wrong', '잘못 옴·부족함'
        MISSING = 'missing', '오지 않음'

    class Status(models.TextChoices):
        REQUESTED = 'requested', '확인 중'
        APPROVED = 'approved', '환불 승인'
        REJECTED = 'rejected', '환불 거절'

    order = models.OneToOneField('orders.Order', on_delete=models.CASCADE, related_name='refund_request')
    reason = models.CharField(max_length=10, choices=Reason.choices)
    detail = models.TextField(max_length=1000)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.REQUESTED)
    # 환불에 반대하는 판매자의 의견
    opinion = models.TextField(max_length=1000, blank=True)
    # 관리자가 거절한 이유
    decision_reason = models.TextField(max_length=1000, blank=True)
    decided_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name='+')
    decided_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)


class RefundPhoto(models.Model):
    request = models.ForeignKey(RefundRequest, on_delete=models.CASCADE, related_name='photos')
    image = models.ImageField(upload_to='refunds/%Y/%m/', storage=PrivateStorage())

    class Meta:
        ordering = ['id']
