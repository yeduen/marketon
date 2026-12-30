from unittest.mock import Mock, patch

import requests
from django.core.cache import cache
from django.test import SimpleTestCase, override_settings
from rest_framework.test import APITestCase

from . import sms
from .models import PhoneVerification

PHONE = '01012345678'
KEY = 'test-aligo-key'
ACCEPTED = {'result_code': 1, 'message': 'success', 'msg_id': 1, 'success_cnt': 1, 'error_cnt': 0, 'msg_type': 'SMS'}
REFUSED = {'result_code': -101, 'message': f'인증오류입니다. {PHONE} 010-1234-5678 {KEY}'}

aligo_settings = override_settings(
    DEBUG=False, SMS_SENDER='apps.users.sms.aligo_sender',
    ALIGO_API_KEY=KEY, ALIGO_USER_ID='marketon', ALIGO_SENDER='02-1234-5678')


def aligo(answer=None, **kwargs):
    """알리고 서버를 흉내 냄. 실제 문자는 나가지 않음"""
    return patch('apps.users.sms.requests.post', return_value=Mock(json=Mock(return_value=answer)), **kwargs)


@aligo_settings
class AligoSenderTests(SimpleTestCase):
    def test_sends_the_text(self):
        with aligo(ACCEPTED) as post:
            sms.send_sms(PHONE, '안녕하세요')

        self.assertEqual(post.call_args.args, ('https://apis.aligo.in/send/',))
        self.assertEqual(post.call_args.kwargs['data'], {
            'key': KEY, 'user_id': 'marketon', 'sender': '0212345678', 'receiver': PHONE, 'msg': '안녕하세요'})
        self.assertTrue(post.call_args.kwargs['timeout'])

    def test_test_mode_asks_aligo_not_to_deliver(self):
        with aligo(ACCEPTED) as post:
            sms.aligo_sender(PHONE, '시험', test=True)

        self.assertEqual(post.call_args.kwargs['data']['testmode_yn'], 'Y')

    def test_anything_but_an_accepted_text_is_an_error(self):
        for answer in (REFUSED, {**ACCEPTED, 'success_cnt': 0, 'error_cnt': 1}, {}, [], None):
            with self.subTest(answer=answer), aligo(answer), self.assertRaises(sms.SmsError):
                sms.send_sms(PHONE, '안녕하세요')

    def test_a_refusal_says_why_without_private_values(self):
        with aligo(REFUSED), self.assertRaises(sms.SmsError) as caught:
            sms.send_sms(PHONE, '안녕하세요')

        message = str(caught.exception)
        self.assertIn('-101', message)
        self.assertIn('인증오류입니다.', message)
        for private in (PHONE, '1234', '5678', KEY):
            self.assertNotIn(private, message)

    def test_an_answer_that_is_not_json_is_an_error(self):
        with aligo() as post, self.assertRaises(sms.SmsError):
            post.return_value.json.side_effect = ValueError
            sms.send_sms(PHONE, '안녕하세요')

    def test_nothing_is_sent_without_every_setting(self):
        for name in ('ALIGO_API_KEY', 'ALIGO_USER_ID', 'ALIGO_SENDER'):
            with (self.subTest(name=name), override_settings(**{name: ''}), aligo(ACCEPTED) as post,
                  self.assertRaisesMessage(sms.SmsError, name)):
                sms.send_sms(PHONE, '안녕하세요')
            post.assert_not_called()


@aligo_settings
class AligoPhoneCodeTests(APITestCase):
    """인증번호 요청부터 알리고까지 이어서 확인"""
    def setUp(self):
        cache.clear()

    def request_code(self):
        return self.client.post('/api/auth/phone/send/', {'phone': PHONE}, format='json')

    def test_code_goes_out_by_text_only(self):
        with aligo(ACCEPTED) as post:
            response = self.request_code()

        self.assertEqual(response.status_code, 200, response.data)
        self.assertNotIn('dev_code', response.data)
        self.assertRegex(post.call_args.kwargs['data']['msg'], r'\d{6}')
        self.assertTrue(PhoneVerification.objects.exists())

    def test_failures_are_503_and_logs_hold_nothing_private(self):
        lost = requests.ConnectionError(f'{KEY} {PHONE}')
        for name, server in (('거절', aligo(REFUSED)), ('연결 실패', aligo(side_effect=lost)),
                             ('시간 초과', aligo(side_effect=requests.Timeout(PHONE)))):
            with self.subTest(name), server as post, self.assertLogs('apps.users.phone', 'ERROR') as logs:
                response = self.request_code()

                self.assertEqual(response.status_code, 503)
                self.assertFalse(PhoneVerification.objects.exists())
                log = '\n'.join(logs.output)
                self.assertIn('SmsError', log)
                for private in (PHONE, KEY, post.call_args.kwargs['data']['msg']):
                    self.assertNotIn(private, log)
