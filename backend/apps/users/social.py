"""구글·카카오 로그인의 공통 부분. 회원이면 로그인시키고, 처음이면 가입용 증표(signup_token)를 줌"""
import logging
import secrets

import requests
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

SIGNUP_MAX_AGE = 30 * 60
EMAIL_TAKEN = '이미 이 이메일로 가입한 계정이 있습니다. 가입할 때 쓴 방법으로 로그인해주세요.'


class SocialUnavailable(APIException):
    status_code = status.HTTP_503_SERVICE_UNAVAILABLE

    def __init__(self, label):
        super().__init__(f'지금은 {label} 로그인을 쓸 수 없습니다. 잠시 후 다시 시도해주세요.')


def make_signup_token(provider, person):
    return signing.dumps(person, salt=f'users.{provider}-signup')


class SocialLoginView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    provider = label = None

    def is_configured(self):
        raise NotImplementedError

    def get_login_url(self):
        """로그인 화면 주소. 위조를 막는 state는 브라우저가 만들어 덧붙임"""
        raise NotImplementedError

    def fetch_person(self, code):
        """code로 로그인한 사람을 확인해 {id, email, name}을 돌려줌. 이메일을 모르면 빈 문자열"""
        raise NotImplementedError

    def try_again(self):
        return ValidationError({'detail': f'{self.label} 로그인을 확인하지 못했습니다. 다시 로그인해주세요.'})

    def call(self, method, url, **kwargs):
        """로그인 회사의 서버를 부름. 이미 썼거나 오래된 code만 사용자가 다시 하면 되는 문제임"""
        try:
            response = requests.request(method, url, timeout=8, **kwargs)
            data = response.json()
        except (requests.RequestException, ValueError) as error:
            logger.error('%s에 연결하지 못함: %s', self.label, type(error).__name__)
            raise SocialUnavailable(self.label)
        if response.status_code != 200:
            if data.get('error') == 'invalid_grant':
                raise self.try_again()
            logger.error('%s 로그인 오류: %s', self.label, data.get('error_code') or data.get('error') or data.get('code'))
            raise SocialUnavailable(self.label)
        return data

    def initial(self, request, *args, **kwargs):
        super().initial(request, *args, **kwargs)
        if not self.is_configured():
            raise SocialUnavailable(self.label)

    def get(self, request):
        return Response({'url': self.get_login_url()})

    def post(self, request):
        code = request.data.get('code')
        if not code or not isinstance(code, str):
            raise self.try_again()
        person = self.fetch_person(code)

        users = get_user_model().objects
        user = users.filter(**{f'{self.provider}_id': person['id']}).first()
        if user:
            if not user.is_active:
                raise ValidationError({'detail': '이용할 수 없는 계정입니다.'})
            return login_response(request, user, status.HTTP_200_OK)
        # 다른 방법으로 가입할 때는 이메일이 본인 것인지 확인하지 않으므로, 이메일이 같다고 자동으로 연결하지 않음
        if person['email'] and users.filter(email__iexact=person['email']).exists():
            raise ValidationError({'detail': EMAIL_TAKEN})
        return Response({
            'signup_token': make_signup_token(self.provider, person),
            'email': person['email'],
            'name': person['name'],
        })


class SocialRegisterSerializer(MemberInfoSerializer):
    signup_token = serializers.CharField()
    provider = label = None

    def validate_signup_token(self, value):
        try:
            person = signing.loads(value, salt=f'users.{self.provider}-signup', max_age=SIGNUP_MAX_AGE)
        except signing.BadSignature:
            raise serializers.ValidationError(f'시간이 지나 {self.label} 로그인을 다시 해야 합니다.')
        users = get_user_model().objects
        if users.filter(**{f'{self.provider}_id': person['id']}).exists():
            raise serializers.ValidationError(f'이미 가입한 {self.label} 계정입니다. {self.label}로 로그인해주세요.')
        if person['email'] and users.filter(email__iexact=person['email']).exists():
            raise serializers.ValidationError(EMAIL_TAKEN)
        return person

    def create(self, validated_data):
        person = validated_data.pop('signup_token')
        # 비밀번호가 없는 계정이라 아이디로는 로그인할 수 없음
        return self.create_member(
            validated_data,
            username=f'{self.provider}_{secrets.token_hex(5)}',
            email=person['email'] or validated_data.pop('email'),
            first_name=person['name'][:150],
            **{f'{self.provider}_id': person['id']})


class SocialRegisterView(APIView):
    """처음 로그인한 사람의 가입. 가입하면 바로 로그인됨"""
    authentication_classes = []
    permission_classes = [AllowAny]
    serializer_class = None

    def post(self, request):
        serializer = self.serializer_class(data=request.data)
        with translation.override('ko'):
            serializer.is_valid(raise_exception=True)
        return login_response(request, serializer.save(), status.HTTP_201_CREATED)
