from datetime import timedelta
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import override_settings
from django.utils import timezone
from rest_framework.test import APITestCase

from .models import PhoneVerification

SEND_URL = '/api/auth/phone/send/'
VERIFY_URL = '/api/auth/phone/verify/'
PHONE = '01012345678'


class PhoneVerificationTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.sent = []
        patcher = patch('apps.users.sms.console_sender', lambda phone, text: self.sent.append((phone, text)))
        patcher.start()
        self.addCleanup(patcher.stop)

    def send(self, phone=PHONE):
        with override_settings(DEBUG=True):
            return self.client.post(SEND_URL, {'phone': phone}, format='json')

    def verify(self, code, phone=PHONE):
        return self.client.post(VERIFY_URL, {'phone': phone, 'code': code}, format='json')

    def age(self, **delta):
        PhoneVerification.objects.update(created_at=timezone.now() - timedelta(**delta))

    def test_code_is_sent_and_verified(self):
        response = self.send('010-1234-5678')

        self.assertEqual(response.status_code, 200, response.data)
        phone, text = self.sent[0]
        self.assertEqual(phone, PHONE)
        self.assertIn(response.data['dev_code'], text)
        self.assertNotIn(response.data['dev_code'], PhoneVerification.objects.get().code_hash)

        verified = self.verify(response.data['dev_code'], '010 1234 5678')
        self.assertEqual(verified.status_code, 200, verified.data)
        self.assertTrue(verified.data['phone_token'])

    def test_a_code_works_only_once_and_only_for_its_phone(self):
        code = self.send().data['dev_code']

        self.assertEqual(self.verify(code, '01099998888').status_code, 400)
        self.assertEqual(self.verify(code).status_code, 200)
        self.assertEqual(self.verify(code).status_code, 400)

    def test_five_wrong_guesses_lock_the_code(self):
        code = self.send().data['dev_code']
        wrong = '000000' if code != '000000' else '111111'
        for _ in range(5):
            self.assertEqual(self.verify(wrong).status_code, 400)

        self.assertEqual(self.verify(code).status_code, 400)

    def test_code_expires_after_three_minutes(self):
        code = self.send().data['dev_code']
        self.age(minutes=3, seconds=1)

        self.assertEqual(self.verify(code).status_code, 400)

    def test_resending_waits_a_minute_and_replaces_the_old_code(self):
        first = self.send().data['dev_code']
        self.assertEqual(self.send().status_code, 429)
        self.age(seconds=61)
        second = self.send().data['dev_code']

        if first != second:
            self.assertEqual(self.verify(first).status_code, 400)
        self.assertEqual(self.verify(second).status_code, 200)

    def test_one_phone_gets_at_most_five_codes_a_day(self):
        for _ in range(5):
            self.assertEqual(self.send().status_code, 200)
            self.age(minutes=2)

        self.assertEqual(self.send().status_code, 429)

    def test_one_visitor_cannot_text_many_phones(self):
        statuses = [self.send(f'010{i:08d}').status_code for i in range(21)]

        self.assertEqual(statuses, [200] * 20 + [429])

    def test_bad_and_registered_phones_are_rejected(self):
        get_user_model().objects.create_user('owner', 'owner@example.com', phone_number=PHONE)

        for phone in ('', '0212345678', '010123', 'abc', PHONE):
            with self.subTest(phone=phone):
                self.assertEqual(self.send(phone).status_code, 400)
        self.assertEqual(self.sent, [])

    def test_code_is_never_in_the_response_outside_development(self):
        with override_settings(DEBUG=False, SMS_SENDER='apps.users.test_phone.fake_sender'):
            response = self.client.post(SEND_URL, {'phone': PHONE}, format='json')

        self.assertEqual(response.status_code, 200)
        self.assertNotIn('dev_code', response.data)

    def test_sending_is_unavailable_without_a_real_sender_outside_development(self):
        with override_settings(DEBUG=False):
            response = self.client.post(SEND_URL, {'phone': PHONE}, format='json')

        self.assertEqual(response.status_code, 503)
        self.assertFalse(PhoneVerification.objects.exists())


def fake_sender(phone, text):
    pass
