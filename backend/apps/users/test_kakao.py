from unittest.mock import Mock, patch
from urllib.parse import parse_qs, urlparse

from django.contrib.auth import get_user_model
from django.test import override_settings
from rest_framework.test import APITestCase

from .phone import make_phone_token
from .social import make_signup_token
from .test_consent import AGREED

KAKAO_URL = '/api/auth/kakao/'
REGISTER_URL = '/api/auth/kakao/register/'
PHONE = '01012345678'
CALLBACK = 'http://localhost:5173/auth/kakao/callback'
PERSON = {'id': '777', 'email': '', 'name': '춘식이'}


def answer(data, status_code=200):
    return Mock(status_code=status_code, json=lambda: data)


TOKEN = answer({'access_token': 'kakao-token'})
PROFILE = answer({'id': 777, 'kakao_account': {'profile': {'nickname': '춘식이'}}})


@override_settings(KAKAO_REST_API_KEY='test-key', KAKAO_CLIENT_SECRET='test-secret', KAKAO_REDIRECT_URI=CALLBACK)
class KakaoLoginTests(APITestCase):
    def login(self, *answers):
        with patch('apps.users.social.requests.request', side_effect=answers or [TOKEN, PROFILE]) as request:
            response = self.client.post(KAKAO_URL, {'code': 'the-code'}, format='json')
        self.kakao_request = request
        return response

    def test_gives_the_address_of_the_kakao_screen(self):
        response = self.client.get(KAKAO_URL)

        url = urlparse(response.data['url'])
        self.assertEqual((url.scheme, url.netloc), ('https', 'kauth.kakao.com'))
        self.assertEqual(parse_qs(url.query), {
            'client_id': ['test-key'], 'redirect_uri': [CALLBACK], 'response_type': ['code']})

    def test_without_keys_says_it_is_unavailable(self):
        with override_settings(KAKAO_REST_API_KEY=''):
            response = self.client.get(KAKAO_URL)
        self.assertEqual(response.status_code, 503)
        self.assertIn('카카오', response.data['detail'])

    def test_member_is_logged_in(self):
        user = get_user_model().objects.create_user('kakao_abc', 'a@example.com', kakao_id='777')
        # 구글 번호가 우연히 같아도 다른 사람임
        get_user_model().objects.create_user('google_abc', 'b@example.com', google_id='777')

        response = self.login()

        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(response.data['user']['id'], user.id)
        self.assertIn('token', response.data)
        token_call, profile_call = self.kakao_request.call_args_list
        self.assertEqual(token_call.kwargs['data']['code'], 'the-code')
        self.assertEqual(profile_call.kwargs['headers'], {'Authorization': 'Bearer kakao-token'})

    def test_newcomer_is_asked_for_more_and_not_created_yet(self):
        response = self.login()

        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual((response.data['email'], response.data['name']), ('', '춘식이'))
        self.assertIn('signup_token', response.data)
        self.assertNotIn('token', response.data)
        self.assertFalse(get_user_model().objects.exists())

    def test_nickname_is_optional(self):
        response = self.login(TOKEN, answer({'id': 777}))
        self.assertEqual((response.status_code, response.data['name']), (200, ''))

    def test_used_code_can_be_tried_again(self):
        self.assertEqual(self.login(answer({'error': 'invalid_grant'}, 400)).status_code, 400)

    def test_our_setup_problem_is_not_the_users_fault(self):
        with self.assertLogs('apps.users.social', 'ERROR') as logs:
            wrong_key = self.login(answer({'error': 'invalid_client', 'error_code': 'KOE010'}, 401))
            no_profile = self.login(TOKEN, answer({'code': -401, 'msg': 'no'}, 401))

        self.assertEqual([wrong_key.status_code, no_profile.status_code], [503, 503])
        self.assertIn('KOE010', logs.output[0])


class KakaoRegisterTests(APITestCase):
    def register(self, **changes):
        return self.client.post(REGISTER_URL, {
            'signup_token': make_signup_token('kakao', PERSON), 'email': 'new@example.com',
            'member_type': 'buyer', 'phone_token': make_phone_token(PHONE),
            'postal_code': '58217', 'address': '전남 나주시 시청길 22', **AGREED, **changes}, format='json')

    def test_creates_the_user_and_logs_in(self):
        response = self.register()

        self.assertEqual(response.status_code, 201, response.data)
        user = get_user_model().objects.get()
        self.assertEqual(
            (user.kakao_id, user.google_id, user.email, user.first_name, user.phone_number),
            ('777', None, 'new@example.com', '춘식이', PHONE))
        self.assertFalse(user.has_usable_password())
        self.assertIn('token', response.data)

    def test_email_is_required_and_unused(self):
        get_user_model().objects.create_user('farmer', 'Farmer@example.com', 'green-Farm-2027')
        for email in ('', 'nope', 'farmer@example.com'):
            with self.subTest(email=email):
                response = self.register(email=email)
                self.assertEqual((response.status_code, list(response.data)), (400, ['email']))

    def test_google_signup_token_is_not_accepted(self):
        response = self.register(signup_token=make_signup_token('google', PERSON))
        self.assertEqual((response.status_code, list(response.data)), (400, ['signup_token']))

    def test_cannot_register_twice(self):
        self.assertEqual(self.register().status_code, 201)
        response = self.register(email='b@example.com', phone_token=make_phone_token('01099998888'))
        self.assertEqual((response.status_code, list(response.data)), (400, ['signup_token']))
