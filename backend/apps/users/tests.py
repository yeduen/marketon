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
            'seller_requested': False, 'needs_consent': True,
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


class MyInfoTests(APITestCase):
    def setUp(self):
        self.user = get_user_model().objects.create_user(
            'buyer', 'buyer@example.com', 'test-pass-123', phone_number='01012345678', address='나주시')
        self.client.force_authenticate(self.user)

    def change_password(self, **changes):
        return self.client.post('/api/auth/password/', {
            'current_password': 'test-pass-123', 'password': 'new-Farm-2027', 'password_confirm': 'new-Farm-2027',
            **changes}, format='json')

    def test_changes_my_name_and_address_only(self):
        response = self.client.patch(PROFILE_URL, {
            'first_name': '김구매', 'postal_code': '58217', 'address': '전남 나주시 시청길 22', 'address_detail': '',
            'is_staff': True, 'is_seller': True, 'username': 'boss', 'email': 'x@example.com', 'phone_number': '010'},
            format='json')

        self.assertEqual(response.status_code, 200, response.data)
        self.user.refresh_from_db()
        self.assertEqual((self.user.first_name, self.user.postal_code, self.user.address),
                         ('김구매', '58217', '전남 나주시 시청길 22'))
        self.assertEqual((self.user.is_staff, self.user.is_seller, self.user.username, self.user.email, self.user.phone_number),
                         (False, False, 'buyer', 'buyer@example.com', '01012345678'))
        self.assertEqual((response.data['address'], response.data['has_password']), ('전남 나주시 시청길 22', True))

    def test_bad_addresses_are_rejected(self):
        for field, value in (('postal_code', '12'), ('postal_code', ''), ('address', ' ')):
            response = self.client.patch(PROFILE_URL, {field: value}, format='json')
            self.assertEqual((response.status_code, list(response.data)), (400, [field]))

    def test_changes_the_password(self):
        self.assertEqual(self.change_password().status_code, 200)
        self.client.force_authenticate(None)
        for password, status in (('test-pass-123', 400), ('new-Farm-2027', 200)):
            self.assertEqual(self.client.post(
                LOGIN_URL, {'username': 'buyer', 'password': password}, format='json').status_code, status)

    def test_password_needs_the_current_one_and_must_be_good(self):
        for field, value in (('current_password', 'wrong'), ('password_confirm', 'different'), ('password', '12345678')):
            changes = {field: value}
            if field == 'password':
                changes['password_confirm'] = value
            response = self.change_password(**changes)
            self.assertEqual((response.status_code, list(response.data)), (400, [field]))
        self.user.refresh_from_db()
        self.assertTrue(self.user.check_password('test-pass-123'))

    def test_social_members_have_no_password_to_change(self):
        self.user.set_unusable_password()
        self.user.save()
        self.assertFalse(self.client.get(PROFILE_URL).data['has_password'])
        self.assertEqual(self.change_password().status_code, 400)

    def test_login_is_required(self):
        self.client.force_authenticate(None)
        self.assertEqual(self.client.patch(PROFILE_URL, {}).status_code, 401)
        self.assertEqual(self.change_password().status_code, 401)
