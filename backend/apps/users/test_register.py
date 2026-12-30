import time
from unittest.mock import patch

from django.contrib.auth import get_user_model
from rest_framework.test import APITestCase

from .phone import make_phone_token
from .test_consent import AGREED

REGISTER_URL = '/api/auth/register/'
PASSWORD = 'green-Farm-2027'
PHONE = '01012345678'


class RegisterTests(APITestCase):
    def register(self, **changes):
        return self.client.post(REGISTER_URL, {
            'username': 'newbie', 'email': 'newbie@example.com',
            'password': PASSWORD, 'password_confirm': PASSWORD,
            'member_type': 'buyer', 'phone_token': make_phone_token(PHONE),
            'postal_code': '58217', 'address': '전남 나주시 시청길 22', 'address_detail': '101호', **AGREED, **changes}, format='json')

    def assert_rejected(self, field, **changes):
        response = self.register(**changes)
        self.assertEqual(response.status_code, 400, response.data)
        self.assertEqual(list(response.data), [field])
        return str(response.data[field][0])

    def test_creates_the_user_and_logs_in(self):
        response = self.register()

        self.assertEqual(response.status_code, 201, response.data)
        user = get_user_model().objects.get(username='newbie')
        self.assertEqual(user.email, 'newbie@example.com')
        self.assertTrue(user.check_password(PASSWORD))
        self.assertEqual(response.data['user']['username'], 'newbie')
        self.assertNotIn(PASSWORD, response.content.decode())

        profile = self.client.get(
            '/api/auth/profile/', HTTP_AUTHORIZATION=f"Bearer {response.data['token']}")
        self.assertEqual(profile.data['id'], user.id)
        self.assertIn('refresh_token', response.data)

    def test_saves_the_verified_phone_and_address(self):
        self.register()

        user = get_user_model().objects.get(username='newbie')
        self.assertEqual(
            (user.phone_number, user.postal_code, user.address, user.address_detail),
            (PHONE, '58217', '전남 나주시 시청길 22', '101호'))

    def test_phone_must_be_verified_and_unused(self):
        self.assert_rejected('phone_token', phone_token='made-up')
        with patch('django.core.signing.time.time', return_value=time.time() - 31 * 60):
            old_token = make_phone_token(PHONE)
        self.assert_rejected('phone_token', phone_token=old_token)

        self.assertEqual(self.register().status_code, 201)
        self.assertEqual(
            self.assert_rejected('phone_token', username='second', email='second@example.com'),
            '이미 가입된 휴대폰번호입니다.')

    def test_address_is_checked(self):
        self.assert_rejected('postal_code', postal_code='123')
        self.assert_rejected('address', address=' ')
        self.assertEqual(self.register(address_detail='').status_code, 201)

    def test_buyer_does_not_ask_to_sell(self):
        self.assertFalse(self.register().data['user']['seller_requested'])

    def test_seller_waits_for_an_admin(self):
        self.assert_rejected('member_type', member_type='admin')
        user = self.register(member_type='seller').data['user']

        self.assertEqual((user['is_seller'], user['seller_requested']), (False, True))

    def test_cannot_give_itself_a_role(self):
        self.register(is_staff=True, is_superuser=True, is_seller=True)

        user = get_user_model().objects.get(username='newbie')
        self.assertEqual((user.is_staff, user.is_superuser, user.is_seller), (False, False, False))

    def test_taken_username_and_email_are_rejected_ignoring_case(self):
        get_user_model().objects.create_user('Farmer', 'farmer@example.com', PASSWORD)

        self.assertEqual(self.assert_rejected('username', username='farmer'), '이미 사용 중인 아이디입니다.')
        self.assertEqual(self.assert_rejected('email', email='Farmer@Example.com'), '이미 가입된 이메일입니다.')

    def test_bad_username_and_email_are_rejected(self):
        for username in ('abc', 'a' * 21, 'has space', '한글아이디', 'a@b.c'):
            with self.subTest(username=username):
                self.assert_rejected('username', username=username)
        self.assert_rejected('email', email='not-an-email')

    def test_passwords_must_match(self):
        self.assertEqual(
            self.assert_rejected('password_confirm', password_confirm='other'), '비밀번호가 서로 다릅니다.')

    def test_weak_passwords_are_rejected_in_korean(self):
        for password in ('Ab3-x', '84629173', 'password123', 'newbie123'):
            with self.subTest(password=password):
                message = self.assert_rejected('password', password=password, password_confirm=password)
                self.assertRegex(message, '비밀번호')

    def test_missing_fields_are_rejected(self):
        response = self.client.post(REGISTER_URL, {}, format='json')

        self.assertEqual(response.status_code, 400)
        self.assertCountEqual(response.data, [
            'member_type', 'username', 'email', 'password', 'password_confirm',
            'phone_token', 'postal_code', 'address', *AGREED])

    def test_an_expired_token_does_not_block_registration(self):
        self.client.credentials(HTTP_AUTHORIZATION='Bearer broken')

        self.assertEqual(self.register().status_code, 201)
