"""구글 로그인: 구글이 준 code를 확인해, 회원이면 로그인시키고 처음이면 가입용 증표(signup_token)를 줌"""
import logging
import secrets
from urllib.parse import urlencode

import jwt
import requests
from django.conf import settings
from django.contrib.auth import get_user_model
from django.core import signing
from django.utils import translation
from rest_framework import serializers, status
from rest_framework.exceptions import APIException, ValidationError
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from .serializers import MemberInfoSerializer
from .views import login_response

logger = logging.getLogger(__name__)

AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth'
TOKEN_URL = 'https://oauth2.googleapis.com/token'
ISSUERS = ['https://accounts.google.com', 'accounts.google.com']
SIGNUP_SALT = 'users.google-signup'
SIGNUP_MAX_AGE = 30 * 60
TRY_AGAIN = '구글 로그인을 확인하지 못했습니다. 다시 로그인해주세요.'
EMAIL_TAKEN = '이미 이 이메일로 가입한 계정이 있습니다. 아이디와 비밀번호로 로그인해주세요.'


class GoogleUnavailable(APIException):
    status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    default_detail = '지금은 구글 로그인을 쓸 수 없습니다. 잠시 후 다시 시도해주세요.'


def make_signup_token(google_id, email, name):
    return signing.dumps({'google_id': google_id, 'email': email, 'name': name}, salt=SIGNUP_SALT)


def fetch_claims(code):
    """code를 구글에 보내 로그인한 사람의 정보를 받음"""
    try:
        response = requests.post(TOKEN_URL, timeout=8, data={
            'grant_type': 'authorization_code',
            'code': code,
            'client_id': settings.GOOGLE_CLIENT_ID,
            'client_secret': settings.GOOGLE_CLIENT_SECRET,
            'redirect_uri': settings.GOOGLE_REDIRECT_URI,
        })
        data = response.json()
    except (requests.RequestException, ValueError) as error:
        logger.error('구글에 연결하지 못함: %s', type(error).__name__)
        raise GoogleUnavailable()

    if response.status_code != 200:
        # 이미 썼거나 오래된 code. 나머지는 키나 주소 설정이 잘못된 것
        if data.get('error') == 'invalid_grant':
            raise ValidationError({'detail': TRY_AGAIN})
        logger.error('구글 로그인 설정 오류: %s', data.get('error'))
        raise GoogleUnavailable()

    try:
        # 구글에서 HTTPS로 직접 받은 값이라 서명은 확인하지 않아도 됨 (OpenID Connect Core 3.1.3.7)
        claims = jwt.decode(
            data.get('id_token'), audience=settings.GOOGLE_CLIENT_ID, issuer=ISSUERS, leeway=60,
            options={'verify_signature': False, 'verify_aud': True, 'verify_iss': True, 'verify_exp': True,
                     'require': ['aud', 'iss', 'exp', 'sub', 'email']})
    except jwt.InvalidTokenError:
        raise ValidationError({'detail': TRY_AGAIN})
    if claims.get('email_verified') is not True:
        raise ValidationError({'detail': '구글에서 이메일 확인을 마친 계정만 쓸 수 있습니다.'})
    return claims


class GoogleLoginView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]

    def initial(self, request, *args, **kwargs):
        super().initial(request, *args, **kwargs)
        if not (settings.GOOGLE_CLIENT_ID and settings.GOOGLE_CLIENT_SECRET):
            raise GoogleUnavailable()

    def get(self, request):
        """구글 로그인 화면 주소. 위조를 막는 state는 브라우저가 만들어 덧붙임"""
        return Response({'url': f'{AUTH_URL}?' + urlencode({
            'client_id': settings.GOOGLE_CLIENT_ID,
            'redirect_uri': settings.GOOGLE_REDIRECT_URI,
            'response_type': 'code',
            'scope': 'openid email profile',
            'prompt': 'select_account',
        })})

    def post(self, request):
        code = request.data.get('code')
        if not code or not isinstance(code, str):
            raise ValidationError({'detail': TRY_AGAIN})
        claims = fetch_claims(code)

        users = get_user_model().objects
        user = users.filter(google_id=claims['sub']).first()
        if user:
            if not user.is_active:
                raise ValidationError({'detail': '이용할 수 없는 계정입니다.'})
            return login_response(request, user, status.HTTP_200_OK)
        # 비밀번호 가입은 이메일이 본인 것인지 확인하지 않으므로, 이메일이 같다고 자동으로 연결하지 않음
        if users.filter(email__iexact=claims['email']).exists():
            raise ValidationError({'detail': EMAIL_TAKEN})
        name = claims.get('name') or ''
        return Response({
            'signup_token': make_signup_token(claims['sub'], claims['email'], name),
            'email': claims['email'],
            'name': name,
        })


class GoogleRegisterSerializer(MemberInfoSerializer):
    signup_token = serializers.CharField()

    def validate_signup_token(self, value):
        try:
            person = signing.loads(value, salt=SIGNUP_SALT, max_age=SIGNUP_MAX_AGE)
        except signing.BadSignature:
            raise serializers.ValidationError('시간이 지나 구글 로그인을 다시 해야 합니다.')
        users = get_user_model().objects
        if users.filter(google_id=person['google_id']).exists():
            raise serializers.ValidationError('이미 가입한 구글 계정입니다. 구글로 로그인해주세요.')
        if users.filter(email__iexact=person['email']).exists():
            raise serializers.ValidationError(EMAIL_TAKEN)
        return person

    def create(self, validated_data):
        person = validated_data.pop('signup_token')
        # 비밀번호가 없는 계정이라 아이디로는 로그인할 수 없음
        return self.create_member(
            validated_data,
            username=f'google_{secrets.token_hex(5)}',
            email=person['email'],
            google_id=person['google_id'],
            first_name=person['name'][:150])


class GoogleRegisterView(APIView):
    """구글로 처음 로그인한 사람의 가입. 가입하면 바로 로그인됨"""
    authentication_classes = []
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = GoogleRegisterSerializer(data=request.data)
        with translation.override('ko'):
            serializer.is_valid(raise_exception=True)
        return login_response(request, serializer.save(), status.HTTP_201_CREATED)
