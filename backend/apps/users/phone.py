"""휴대폰번호 인증: 인증번호를 문자로 보내고, 맞으면 가입할 때 쓰는 증표(phone_token)를 줌"""
import logging
import re
import secrets
from datetime import timedelta

from django.contrib.auth import get_user_model
from django.core import signing
from django.db.models import F
from django.utils import timezone
from django.utils.crypto import constant_time_compare, salted_hmac
from rest_framework import serializers, status
from rest_framework.exceptions import APIException
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle
from rest_framework.views import APIView

from . import sms
from .models import PhoneVerification

logger = logging.getLogger(__name__)

CODE_LIFETIME = timedelta(minutes=3)
RESEND_WAIT = timedelta(minutes=1)
MAX_CODES_PER_DAY = 5
MAX_ATTEMPTS = 5
TOKEN_SALT = 'users.phone-verified'
TOKEN_MAX_AGE = 30 * 60


def make_phone_token(phone):
    return signing.dumps(phone, salt=TOKEN_SALT)


def read_phone_token(token):
    """인증된 번호를 돌려줌. 가짜이거나 30분이 지났으면 None"""
    try:
        return signing.loads(token, salt=TOKEN_SALT, max_age=TOKEN_MAX_AGE)
    except signing.BadSignature:
        return None


def hash_code(phone, code):
    return salted_hmac('users.phone-code', f'{phone}:{code}', algorithm='sha256').hexdigest()


class TooManyRequests(APIException):
    status_code = status.HTTP_429_TOO_MANY_REQUESTS


class SmsUnavailable(APIException):
    status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    default_detail = '지금은 인증 문자를 보낼 수 없습니다. 잠시 후 다시 시도해주세요.'


def send_code(phone, purpose='인증번호'):
    """인증번호를 문자로 보내고, 화면에 돌려줄 답을 만듦"""
    if not sms.is_available():
        raise SmsUnavailable()
    now = timezone.now()
    # 전화번호를 필요 이상 보관하지 않도록 하루 지난 기록은 지움
    PhoneVerification.objects.filter(created_at__lt=now - timedelta(days=1)).delete()
    recent = PhoneVerification.objects.filter(phone=phone)
    if recent.filter(created_at__gt=now - RESEND_WAIT).exists():
        raise TooManyRequests('인증번호는 1분에 한 번만 받을 수 있습니다. 잠시 후 다시 시도해주세요.')
    if recent.count() >= MAX_CODES_PER_DAY:
        raise TooManyRequests('이 번호로 하루에 받을 수 있는 인증번호를 모두 받았습니다. 내일 다시 시도해주세요.')

    code = f'{secrets.randbelow(10 ** 6):06d}'
    verification = PhoneVerification.objects.create(phone=phone, code_hash=hash_code(phone, code))
    try:
        sms.send_sms(phone, f'[마켓온] {purpose}는 {code}입니다. 3분 안에 입력해주세요.')
    except Exception:
        verification.delete()
        logger.exception('인증 문자 발송 실패')
        raise SmsUnavailable()

    data = {'detail': '인증번호를 보냈습니다.'}
    if sms.is_test_mode():
        data['dev_code'] = code
    return data


def check_code(phone, code):
    """맞으면 그 번호를 쓴 것으로 표시하고, 틀리면 ValidationError"""
    # 가장 최근에 보낸 번호만 유효함
    verification = PhoneVerification.objects.filter(phone=phone).order_by('-id').first()
    if (verification is None or verification.used
            or verification.created_at < timezone.now() - CODE_LIFETIME):
        raise serializers.ValidationError({'code': ['인증번호를 다시 받아주세요.']})

    # 맞는지 보기 전에 횟수부터 올려, 동시에 여러 번 시도해도 5번을 넘지 못하게 함
    current = PhoneVerification.objects.filter(pk=verification.pk, used=False)
    if not current.filter(attempts__lt=MAX_ATTEMPTS).update(attempts=F('attempts') + 1):
        raise serializers.ValidationError({'code': ['여러 번 틀렸습니다. 인증번호를 다시 받아주세요.']})
    if not constant_time_compare(verification.code_hash, hash_code(phone, code)):
        raise serializers.ValidationError({'code': ['인증번호가 맞지 않습니다.']})
    if not current.update(used=True):
        raise serializers.ValidationError({'code': ['인증번호를 다시 받아주세요.']})


class PhoneSerializer(serializers.Serializer):
    phone = serializers.CharField(max_length=20, error_messages={'blank': '휴대폰번호를 입력해주세요.'})

    def validate_phone(self, value):
        phone = re.sub(r'[\s-]', '', value)
        if not re.fullmatch(r'01[016789][0-9]{7,8}', phone):
            raise serializers.ValidationError('휴대폰번호를 정확히 입력해주세요.')
        return phone


class PhoneCodeSerializer(PhoneSerializer):
    code = serializers.CharField(max_length=6, error_messages={'blank': '인증번호를 입력해주세요.'})


class PhoneSendThrottle(AnonRateThrottle):
    """한 사람이 여러 번호로 문자를 마구 보내지 못하게 함"""
    scope = 'phone_send'
    rate = '20/hour'


class SendPhoneCodeView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [PhoneSendThrottle]

    def throttled(self, request, wait):
        raise TooManyRequests('인증번호를 너무 많이 요청했습니다. 한 시간 뒤에 다시 시도해주세요.')

    def post(self, request):
        serializer = PhoneSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        phone = serializer.validated_data['phone']
        if get_user_model().objects.filter(phone_number=phone).exists():
            raise serializers.ValidationError({'phone': ['이미 가입된 휴대폰번호입니다.']})

        return Response(send_code(phone))


class VerifyPhoneCodeView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = PhoneCodeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        phone, code = serializer.validated_data['phone'], serializer.validated_data['code']

        check_code(phone, code)
        return Response({'phone_token': make_phone_token(phone)})
