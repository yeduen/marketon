from datetime import timedelta

from django.contrib.auth import get_user_model
from rest_framework.test import APITestCase
from rest_framework_simplejwt.tokens import AccessToken

LOGIN_URL = '/api/auth/login/'
REFRESH_URL = '/api/auth/token/refresh/'
PROFILE_URL = '/api/auth/profile/'


class JWTAuthTests(APITestCase):
    def setUp(self):
        self.user = get_user_model().objects.create_user(
            username='buyer', email='buyer@example.com', password='test-pass-123',
            first_name='Buy', last_name='Er',
        )

    def login(self, password='test-pass-123'):
        return self.client.post(
            LOGIN_URL, {'username': 'buyer', 'password': password}, format='json')

    def test_login_returns_the_user_who_logged_in(self):
        response = self.login()

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data.get('user'), {
            'id': self.user.id,
            'username': 'buyer',
            'email': 'buyer@example.com',
            'first_name': 'Buy',
            'last_name': 'Er',
            'profile_image': None,
            'is_staff': False,
            'is_seller': False,
            'seller_requested': False,
        })

    def test_login_token_opens_the_users_profile(self):
        token = self.login().data['token']

        response = self.client.get(PROFILE_URL, HTTP_AUTHORIZATION=f'Bearer {token}')

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['username'], 'buyer')

    def test_login_rejects_a_wrong_password(self):
        response = self.login(password='wrong')

        self.assertEqual(response.status_code, 400)
        self.assertNotIn('token', response.data)

    def test_login_rejects_an_inactive_user(self):
        self.user.is_active = False
        self.user.save()

        self.assertEqual(self.login().status_code, 400)

    def test_login_ignores_an_expired_token_header(self):
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.expired_token()}')

        self.assertEqual(self.login().status_code, 200)

    def test_refresh_token_gives_a_working_access_token(self):
        refresh_token = self.login().data.get('refresh_token')

        response = self.client.post(
            REFRESH_URL, {'refresh_token': refresh_token}, format='json',
            HTTP_AUTHORIZATION=f'Bearer {self.expired_token()}')

        self.assertEqual(response.status_code, 200)
        profile = self.client.get(
            PROFILE_URL, HTTP_AUTHORIZATION=f"Bearer {response.data.get('token')}")
        self.assertEqual(profile.status_code, 200)

    def test_refresh_rejects_an_invalid_token(self):
        response = self.client.post(
            REFRESH_URL, {'refresh_token': 'not-a-token'}, format='json')

        self.assertEqual(response.status_code, 401)

    def test_refresh_requires_a_token(self):
        self.assertEqual(self.client.post(REFRESH_URL, {}, format='json').status_code, 400)

    def test_expired_access_token_is_rejected_with_401(self):
        response = self.client.get(
            PROFILE_URL, HTTP_AUTHORIZATION=f'Bearer {self.expired_token()}')

        self.assertEqual(response.status_code, 401)

    def expired_token(self):
        token = AccessToken.for_user(self.user)
        token.set_exp(lifetime=-timedelta(minutes=1))
        return str(token)
