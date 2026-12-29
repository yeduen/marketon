"""비밀번호 찾기: 가입한 이메일로 링크를 보내고, 그 링크로 새 비밀번호를 정함.

실제 메일을 보내려면 backend/.env 에 EMAIL_HOST 등을 적으면 됨 (.env.example 참고).
"""
import logging
from urllib.parse import urlencode

from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.tokens import default_token_generator
from django.core.cache import cache
from django.core.mail import send_mail
from django.utils import translation
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode
from rest_framework import serializers, status
from rest_framework.exceptions import APIException, ValidationError
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle
from rest_framework.views import APIView

from .phone import TooManyRequests
from .serializers import NewPasswordSerializer, check_new_password

logger = logging.getLogger(__name__)

CONSOLE_BACKEND = 'django.core.mail.backends.console.EmailBackend'
RESEND_WAIT = 60


class MailUnavailable(APIException):
    status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    default_detail = '지금은 메일을 보낼 수 없습니다. 잠시 후 다시 시도해주세요.'


def make_reset_link(user):
    """한 번만 쓸 수 있는 링크. 비밀번호가 바뀌거나 PASSWORD_RESET_TIMEOUT이 지나면 못 씀"""
    query = urlencode({
        'uid': urlsafe_base64_encode(force_bytes(user.pk)),
        'token': default_token_generator.make_token(user),
    })
    return f'{settings.FRONTEND_URL}/password/reset?{query}'


def send_reset_mail(user):
    if user.has_usable_password():
        body = (
            f'안녕하세요, 마켓온입니다.\n\n'
            f'아이디: {user.username}\n\n'
            f'아래 주소를 열어 새 비밀번호를 정해주세요. 한 시간 안에 한 번만 쓸 수 있습니다.\n'
            f'{make_reset_link(user)}\n\n'
            f'직접 요청하지 않았다면 이 메일을 무시해주세요. 비밀번호는 바뀌지 않습니다.\n'
        )
    else:
        label = '카카오' if user.kakao_id else '구글'
        body = (
            f'안녕하세요, 마켓온입니다.\n\n'
            f'이 이메일은 {label} 계정으로 가입되어 있어 마켓온 비밀번호가 없습니다.\n'
            f'로그인 화면에서 {label} 로그인 버튼을 눌러주세요.\n{settings.FRONTEND_URL}/login\n\n'
            f'직접 요청하지 않았다면 이 메일을 무시해주세요.\n'
        )
    # 입력받은 주소가 아니라 가입할 때 등록한 주소로 보냄
    send_mail('[마켓온] 비밀번호 찾기', body, None, [user.email])


def find_user(uid):
    try:
        return get_user_model().objects.get(pk=int(urlsafe_base64_decode(uid)), is_active=True)
    except (ValueError, OverflowError, get_user_model().DoesNotExist):
        return None


class EmailSerializer(serializers.Serializer):
    email = serializers.EmailField(max_length=254)


class ResetSerializer(NewPasswordSerializer):
    uid = serializers.CharField(max_length=100)
    token = serializers.CharField(max_length=100)


class ResetMailThrottle(AnonRateThrottle):
    """한 사람이 여러 주소로 메일을 마구 보내지 못하게 함"""
    scope = 'password_reset'
    rate = '20/hour'


class PasswordResetView(APIView):
    """링크 메일 보내기. 가입한 이메일인지는 답에서 알려주지 않음"""
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [ResetMailThrottle]

    def throttled(self, request, wait):
        raise TooManyRequests('메일을 너무 많이 요청했습니다. 한 시간 뒤에 다시 시도해주세요.')

    def post(self, request):
        serializer = EmailSerializer(data=request.data)
        with translation.override('ko'):
            serializer.is_valid(raise_exception=True)
        email = serializer.validated_data['email']

        # 메일 계정이 없으면 터미널에만 출력되므로, 실제 서비스에서는 보낸 척하지 않음
        test_mode = settings.EMAIL_BACKEND == CONSOLE_BACKEND
        if test_mode and not settings.DEBUG:
            raise MailUnavailable()

        wait_key = f'password-reset:{email.lower()}'
        if not cache.add(wait_key, True, RESEND_WAIT):
            raise TooManyRequests('메일은 1분에 한 번만 받을 수 있습니다. 잠시 후 다시 시도해주세요.')
        try:
            for user in get_user_model().objects.filter(email__iexact=email, is_active=True):
                send_reset_mail(user)
        except Exception:
            cache.delete(wait_key)
            logger.exception('비밀번호 찾기 메일 발송 실패')
            raise MailUnavailable()

        data = {'detail': '가입한 이메일이면 비밀번호를 새로 정하는 링크를 보냈습니다.'}
        if test_mode:
            # 링크는 메일 주인만 받아야 하므로 개발 중에도 답에 넣지 않음
            data['test_mode'] = True
        return Response(data)


class PasswordResetConfirmView(APIView):
    """메일의 링크로 새 비밀번호 정하기"""
    authentication_classes = []
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = ResetSerializer(data=request.data)
        with translation.override('ko'):
            serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        user = find_user(data['uid'])
        if (user is None or not user.has_usable_password()
                or not default_token_generator.check_token(user, data['token'])):
            raise ValidationError({'detail': '링크가 만료됐거나 이미 쓴 링크입니다. 메일을 다시 받아주세요.'})
        check_new_password(data['password'], user)
        user.set_password(data['password'])
        user.save(update_fields=['password'])
        return Response({'detail': '비밀번호를 바꿨습니다.'})
