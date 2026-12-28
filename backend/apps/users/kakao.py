"""카카오 로그인. 이메일은 받지 않으므로 가입할 때 직접 입력받음"""
from urllib.parse import urlencode

from django.conf import settings

from .serializers import EmailSerializer
from .social import SocialLoginView, SocialRegisterSerializer, SocialRegisterView

AUTH_URL = 'https://kauth.kakao.com/oauth/authorize'
TOKEN_URL = 'https://kauth.kakao.com/oauth/token'
PROFILE_URL = 'https://kapi.kakao.com/v2/user/me'


class KakaoLoginView(SocialLoginView):
    provider = 'kakao'
    label = '카카오'

    def is_configured(self):
        return bool(settings.KAKAO_REST_API_KEY and settings.KAKAO_CLIENT_SECRET)

    def get_login_url(self):
        return f'{AUTH_URL}?' + urlencode({
            'client_id': settings.KAKAO_REST_API_KEY,
            'redirect_uri': settings.KAKAO_REDIRECT_URI,
            'response_type': 'code',
        })

    def fetch_person(self, code):
        token = self.call('POST', TOKEN_URL, data={
            'grant_type': 'authorization_code',
            'code': code,
            'client_id': settings.KAKAO_REST_API_KEY,
            'client_secret': settings.KAKAO_CLIENT_SECRET,
            'redirect_uri': settings.KAKAO_REDIRECT_URI,
        }).get('access_token')
        profile = self.call('GET', PROFILE_URL, headers={'Authorization': f'Bearer {token}'})
        if not profile.get('id'):
            raise self.try_again()
        # 닉네임은 동의하지 않으면 오지 않음
        account = profile.get('kakao_account') or {}
        name = (account.get('profile') or {}).get('nickname') or ''
        return {'id': str(profile['id']), 'email': '', 'name': name}


class KakaoRegisterSerializer(EmailSerializer, SocialRegisterSerializer):
    provider = KakaoLoginView.provider
    label = KakaoLoginView.label


class KakaoRegisterView(SocialRegisterView):
    serializer_class = KakaoRegisterSerializer
