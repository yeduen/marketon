import time
from unittest.mock import Mock, patch
from urllib.parse import parse_qs, urlparse

import jwt
import requests
from django.contrib.auth import get_user_model
from django.test import override_settings
from rest_framework.test import APITestCase

from .phone import make_phone_token
from .social import make_signup_token
from .test_consent import AGREED

GOOGLE_URL = '/api/auth/google/'
REGISTER_URL = '/api/auth/google/register/'
PHONE = '01012345678'
CLIENT_ID = 'test-client'
PERSON = {'id': 'google-1', 'email': 'farmer@example.com', 'name': '김농부'}
CALLBACK = 'http://localhost:5173/auth/google/callback'


def google_answer(**changes):
    """구글 토큰 주소가 주는 답을 흉내 냄"""
    claims = {
        'iss': 'https://accounts.google.com', 'aud': CLIENT_ID, 'exp': time.time() + 3600,
        'sub': 'google-1', 'email': 'farmer@example.com', 'email_verified': True, 'name': '김농부', **changes}
    id_token = jwt.encode(claims, 'k' * 32, algorithm='HS256')
    return Mock(status_code=200, json=lambda: {'id_token': id_token})


@override_settings(
    GOOGLE_CLIENT_ID=CLIENT_ID, GOOGLE_CLIENT_SECRET='test-secret', GOOGLE_REDIRECT_URI=CALLBACK)
class GoogleLoginTests(APITestCase):
    def login(self, answer=None, **kwargs):
        with patch('apps.users.social.requests.request', return_value=answer or google_answer(), **kwargs) as post:
            response = self.client.post(GOOGLE_URL, {'code': 'the-code'}, format='json')
        self.google_post = post
        return response

    def make_google_user(self, **fields):
        return get_user_model().objects.create_user(
            'google_abc', 'farmer@example.com', google_id='google-1', **fields)

    def test_gives_the_address_of_the_google_screen(self):
        response = self.client.get(GOOGLE_URL)

        url = urlparse(response.data['url'])
        self.assertEqual((url.scheme, url.netloc), ('https', 'accounts.google.com'))
        query = parse_qs(url.query)
        self.assertEqual(query['client_id'], [CLIENT_ID])
        self.assertEqual(query['redirect_uri'], [CALLBACK])
        self.assertEqual(query['response_type'], ['code'])
        self.assertNotIn('test-secret', response.content.decode())

    def test_without_keys_says_it_is_unavailable(self):
        with override_settings(GOOGLE_CLIENT_SECRET=''):
            self.assertEqual(self.client.get(GOOGLE_URL).status_code, 503)
            self.assertEqual(self.login().status_code, 503)
            self.google_post.assert_not_called()

    def test_member_is_logged_in(self):
        user = self.make_google_user()

        # 구글에서 이메일을 바꿔도 같은 사람임
        response = self.login(google_answer(email='changed@example.com'))

        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(response.data['user']['id'], user.id)
        profile = self.client.get('/api/auth/profile/', HTTP_AUTHORIZATION=f"Bearer {response.data['token']}")
        self.assertEqual(profile.data['id'], user.id)
        sent = self.google_post.call_args.kwargs['data']
        self.assertEqual((sent['code'], sent['redirect_uri']), ('the-code', CALLBACK))

    def test_blocked_member_is_not_logged_in(self):
        self.make_google_user(is_active=False)

        response = self.login()

        self.assertEqual(response.status_code, 400)
        self.assertNotIn('token', response.data)

    def test_newcomer_is_asked_for_more_and_not_created_yet(self):
        response = self.login()

        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual((response.data['email'], response.data['name']), ('farmer@example.com', '김농부'))
        self.assertIn('signup_token', response.data)
        self.assertNotIn('token', response.data)
        self.assertFalse(get_user_model().objects.exists())

    def test_does_not_take_over_a_password_account_with_the_same_email(self):
        user = get_user_model().objects.create_user('farmer', 'Farmer@example.com', 'green-Farm-2027')

        response = self.login()

        self.assertEqual(response.status_code, 400)
        self.assertIn('가입할 때 쓴 방법으로 로그인', str(response.data['detail']))
        user.refresh_from_db()
        self.assertIsNone(user.google_id)

    def test_rejects_answers_not_meant_for_us(self):
        for changes in ({'aud': 'another-app'}, {'iss': 'https://evil.example'},
                        {'exp': time.time() - 3600}, {'email_verified': False}):
            with self.subTest(changes=changes):
                response = self.login(google_answer(**changes))
                self.assertEqual(response.status_code, 400, response.data)
                self.assertNotIn('signup_token', response.data)

    def test_used_code_can_be_tried_again(self):
        response = self.login(Mock(status_code=400, json=lambda: {'error': 'invalid_grant'}))
        self.assertEqual(response.status_code, 400)

    def test_our_setup_problem_or_google_being_down_is_not_the_users_fault(self):
        with self.assertLogs('apps.users.social', 'ERROR') as logs:
            wrong_key = self.login(Mock(status_code=401, json=lambda: {'error': 'invalid_client'}))
            down = self.login(side_effect=requests.ConnectionError())
            not_json = self.login(Mock(status_code=502, json=Mock(side_effect=ValueError)))

        self.assertEqual([wrong_key.status_code, down.status_code, not_json.status_code], [503] * 3)
        self.assertIn('invalid_client', logs.output[0])
        self.assertNotIn('test-secret', ''.join(logs.output))

    def test_code_is_required(self):
        self.assertEqual(self.client.post(GOOGLE_URL, {}, format='json').status_code, 400)


class GoogleRegisterTests(APITestCase):
    def register(self, **changes):
        return self.client.post(REGISTER_URL, {
            'signup_token': make_signup_token('google', PERSON),
            'member_type': 'buyer', 'phone_token': make_phone_token(PHONE),
            'postal_code': '58217', 'address': '전남 나주시 시청길 22', 'address_detail': '101호', **AGREED, **changes},
            format='json')

    def test_creates_the_user_and_logs_in(self):
        response = self.register(email='other@example.com', is_staff=True, is_seller=True)

        self.assertEqual(response.status_code, 201, response.data)
        user = get_user_model().objects.get()
        self.assertEqual(
            (user.google_id, user.email, user.first_name, user.phone_number, user.postal_code, user.address_detail),
            ('google-1', 'farmer@example.com', '김농부', PHONE, '58217', '101호'))
        self.assertEqual((user.is_staff, user.is_seller, user.seller_requested), (False, False, False))
        self.assertFalse(user.has_usable_password())
        self.assertRegex(user.username, r'^[A-Za-z0-9_]{4,20}\Z')
        self.assertEqual(response.data['user']['id'], user.id)
        self.assertIn('refresh_token', response.data)

    def test_seller_waits_for_an_admin(self):
        user = self.register(member_type='seller').data['user']
        self.assertEqual((user['is_seller'], user['seller_requested']), (False, True))

    def test_phone_and_address_are_required(self):
        for field in ('member_type', 'phone_token', 'postal_code', 'address'):
            with self.subTest(field=field):
                response = self.register(**{field: ''})
                self.assertEqual((response.status_code, list(response.data)), (400, [field]))
        self.assertFalse(get_user_model().objects.exists())

    def test_signup_token_must_be_real_and_fresh(self):
        with patch('django.core.signing.time.time', return_value=time.time() - 31 * 60):
            old = make_signup_token('google', PERSON)
        # 휴대폰 증표를 구글 증표로 쓸 수 없음
        for token in ('made-up', old, make_phone_token(PHONE)):
            response = self.register(signup_token=token)
            self.assertEqual((response.status_code, list(response.data)), (400, ['signup_token']))

    def test_cannot_register_twice(self):
        self.assertEqual(self.register().status_code, 201)

        response = self.register(phone_token=make_phone_token('01099998888'))

        self.assertEqual((response.status_code, list(response.data)), (400, ['signup_token']))
        self.assertEqual(get_user_model().objects.count(), 1)
