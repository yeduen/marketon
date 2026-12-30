"""
회원 탈퇴. 법에서 보관하라고 정한 거래 기록(주문, 결제, 환불, 정산)과 약관 동의 기록은 남김.
그 기록들이 누구의 것인지 이어지도록 회원 행은 지우지 않고, 누구인지 알 수 있는 값만 지움
"""
from uuid import uuid4

from django.contrib.auth import get_user_model
from django.db import transaction
from django.db.models import Q
from django.utils import timezone
from rest_framework import status
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.notifications.models import Notification
from apps.orders.models import Order
from apps.payments.models import Payment
from apps.payments.services import settle_pending
from apps.products.models import Product
from apps.settlements.models import PayoutAccount
from apps.settlements.services import unsettled_orders
from apps.upload.models import UploadedFile, UploadedImage

from .models import PhoneVerification
from .phone import check_code, send_code

MOVING = (Order.Status.RECEIVED, Order.Status.PREPARING, Order.Status.SHIPPED)
NO_WAY_TO_CONFIRM = '본인인지 확인할 방법이 없습니다. 고객센터로 탈퇴를 요청해주세요.'


def find_blockers(user):
    """탈퇴하기 전에 끝내야 하는 거래. 이유와, 눌러서 확인할 화면"""
    blockers = []

    def block(count, message, link):
        if count:
            blockers.append({'message': message.format(count), 'link': link})

    for orders, link, moving in (
            (Order.objects.filter(buyer=user), '/my/orders', '배송이 끝나지 않은 주문이 {}건 있습니다.'),
            (Order.objects.filter(seller=user), '/seller/orders', '구매자에게 배송을 마치지 않은 주문이 {}건 있습니다.')):
        block(orders.filter(payment__status=Payment.Status.CONFIRMING).count(),
              '결제 결과를 확인하고 있는 주문이 {}건 있습니다.', link)
        placed = orders.placed()
        block(placed.filter(status__in=MOVING).count(), moving, link)
        block(placed.filter(Q(refund_open=True) | Q(refund_amount__gt=0, refunded_at=None)).count(),
              '환불이 끝나지 않은 주문이 {}건 있습니다.', link)
    # 배송 중인 주문은 위에서 이미 알렸으므로 배송이 끝난 것만 셈
    block(unsettled_orders().filter(seller=user, status=Order.Status.DELIVERED).count(),
          '아직 정산받지 않은 주문이 {}건 있습니다.', '/seller/settlement')
    return blockers


def confirm_method(user):
    """본인인지 확인하는 방법. 구글·카카오 회원은 비밀번호가 없어 가입할 때 인증한 휴대폰으로 확인함"""
    if user.has_usable_password():
        return 'password'
    return 'phone' if user.phone_number else None


def confirm_identity(user, data):
    method = confirm_method(user)
    if method is None:
        raise ValidationError({'detail': NO_WAY_TO_CONFIRM})
    name = 'password' if method == 'password' else 'code'
    value = data.get(name)
    if not value or not isinstance(value, str):
        raise ValidationError({name: ['비밀번호를 입력해주세요.' if method == 'password' else '인증번호를 입력해주세요.']})
    if method == 'phone':
        check_code(user.phone_number, value)
    elif not user.check_password(value):
        raise ValidationError({name: ['비밀번호가 맞지 않습니다.']})


def delete_file(file):
    """되돌릴 수 없으므로 탈퇴가 확정된 뒤에 지움"""
    if file:
        storage, name = file.storage, file.name
        transaction.on_commit(lambda: storage.delete(name), robust=True)


def erase_related(user):
    user.cart_items.all().delete()
    user.notifications.all().delete()
    # 사진 파일도 함께 지워짐
    user.reviews.all().delete()
    user.stories.all().delete()
    user.questions.all().delete()
    user.wishes.all().delete()
    # 관리자에게 간 판매자 신청 알림에는 아이디가 적혀 있음
    Notification.objects.filter(kind=Notification.Kind.MEMBER, body=user.username).delete()
    PayoutAccount.objects.filter(seller=user).delete()
    PhoneVerification.objects.filter(phone=user.phone_number).delete()
    # 결제하지 않은 것은 거래 기록이 아니며, 그만둔 결제에는 받는 사람 정보가 남아 있음
    user.payments.filter(status__in=[Payment.Status.READY, Payment.Status.FAILED]).delete()
    for uploads, field in ((UploadedFile, 'file'), (UploadedImage, 'image')):
        for upload in uploads.objects.filter(uploaded_by=user):
            delete_file(getattr(upload, field))
            upload.delete()
    # 거래와 표시·광고 기록이라 지우지는 않고 팔리지 않게만 함
    Product.objects.filter(created_by=user).update(is_active=False)


def erase_member(user):
    delete_file(user.profile_image)
    # 가입할 때 쓸 수 없는 모양이라 다른 회원과 겹치지 않음
    user.username = f'탈퇴회원-{user.pk}'
    user.email = f'{uuid4().hex}@withdrawn.invalid'
    for name in ('first_name', 'last_name', 'postal_code', 'address', 'address_detail', 'shop_region', 'shop_intro'):
        setattr(user, name, '')
    for name in ('phone_number', 'google_id', 'kakao_id', 'birth_date', 'profile_image', 'shop_name', 'last_login'):
        setattr(user, name, None)
    user.is_seller = user.seller_requested = False
    # 둘 다 이미 받은 로그인 토큰을 바로 못 쓰게 함
    user.is_active = False
    user.set_unusable_password()
    user.withdrawn_at = timezone.now()
    user.save()


@transaction.atomic
def withdraw(user):
    # 장바구니와 상품부터 막은 뒤에 확인해야, 그 사이 들어온 주문을 놓치지 않음. 걸리면 모두 되돌아감
    erase_related(user)
    blockers = find_blockers(user)
    if blockers:
        raise ValidationError({'detail': blockers[0]['message']})
    erase_member(user)


class CanWithdraw(IsAuthenticated):
    message = '관리자 계정은 탈퇴할 수 없습니다.'

    def has_permission(self, request, view):
        return super().has_permission(request, view) and not (request.user.is_staff or request.user.is_superuser)


class WithdrawalView(APIView):
    """GET은 탈퇴할 수 있는지와 본인 확인 방법, POST는 탈퇴"""
    permission_classes = [CanWithdraw]

    def get(self, request):
        user = request.user
        # 답을 못 받았던 결제와 환불이 그 사이 끝났을 수 있음
        settle_pending(user)
        method = confirm_method(user)
        phone = user.phone_number if method == 'phone' else ''
        return Response({
            'method': method,
            'phone': phone and f'{phone[:3]}-****-{phone[-4:]}',
            'blockers': find_blockers(user),
        })

    def post(self, request):
        # 확인하는 동안 바뀐 값(비밀번호, 정산)을 놓치지 않도록 다시 읽음
        user = get_user_model().objects.get(pk=request.user.pk)
        confirm_identity(user, request.data)
        withdraw(user)
        return Response(status=status.HTTP_204_NO_CONTENT)


class WithdrawalCodeView(APIView):
    """비밀번호가 없는 회원의 휴대폰으로 인증번호를 보냄. 번호는 입력받지 않음"""
    permission_classes = [CanWithdraw]

    def post(self, request):
        if confirm_method(request.user) != 'phone':
            raise ValidationError({'detail': '비밀번호로 확인하는 계정입니다.' if request.user.has_usable_password()
                                   else NO_WAY_TO_CONFIRM})
        return Response(send_code(request.user.phone_number, '회원 탈퇴 인증번호'))
