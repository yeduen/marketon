"""구글 로그인"""
from urllib.parse import urlencode

import jwt
from django.conf import settings
from rest_framework.exceptions import ValidationError

from .social import SocialLoginView, SocialRegisterSerializer, SocialRegisterView

AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth'
TOKEN_URL = 'https://oauth2.googleapis.com/token'
ISSUERS = ['https://accounts.google.com', 'accounts.google.com']


class GoogleLoginView(SocialLoginView):
    provider = 'google'
    label = '구글'

    def is_configured(self):
        return bool(settings.GOOGLE_CLIENT_ID and settings.GOOGLE_CLIENT_SECRET)

    def get_login_url(self):
        return f'{AUTH_URL}?' + urlencode({
            'client_id': settings.GOOGLE_CLIENT_ID,
            'redirect_uri': settings.GOOGLE_REDIRECT_URI,
            'response_type': 'code',
            'scope': 'openid email profile',
            'prompt': 'select_account',
        })

    def fetch_person(self, code):
        data = self.call('POST', TOKEN_URL, data={
            'grant_type': 'authorization_code',
            'code': code,
            'client_id': settings.GOOGLE_CLIENT_ID,
            'client_secret': settings.GOOGLE_CLIENT_SECRET,
            'redirect_uri': settings.GOOGLE_REDIRECT_URI,
        })
        try:
            # 구글에서 HTTPS로 직접 받은 값이라 서명은 확인하지 않아도 됨 (OpenID Connect Core 3.1.3.7)
            claims = jwt.decode(
                data.get('id_token'), audience=settings.GOOGLE_CLIENT_ID, issuer=ISSUERS, leeway=60,
                options={'verify_signature': False, 'verify_aud': True, 'verify_iss': True, 'verify_exp': True,
                         'require': ['aud', 'iss', 'exp', 'sub', 'email']})
        except jwt.InvalidTokenError:
            raise self.try_again()
        if claims.get('email_verified') is not True:
            raise ValidationError({'detail': '구글에서 이메일 확인을 마친 계정만 쓸 수 있습니다.'})
        return {'id': claims['sub'], 'email': claims['email'], 'name': claims.get('name') or ''}


class GoogleRegisterSerializer(SocialRegisterSerializer):
    provider = GoogleLoginView.provider
    label = GoogleLoginView.label


class GoogleRegisterView(SocialRegisterView):
    serializer_class = GoogleRegisterSerializer
