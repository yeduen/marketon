import re
from datetime import datetime, timedelta
from unittest import mock

from django.contrib.auth import get_user_model
from django.contrib.auth.tokens import default_token_generator
from django.core import mail
from django.core.cache import cache
from django.test import override_settings
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_encode
from rest_framework.test import APITestCase

REQUEST_URL = '/api/auth/password/reset/'
CONFIRM_URL = '/api/auth/password/reset/confirm/'
LOGIN_URL = '/api/auth/login/'
CONSOLE = 'django.core.mail.backends.console.EmailBackend'
OLD, NEW = 'old-Farm-2026', 'new-Orchard-2027'


@override_settings(FRONTEND_URL='https://shop.example')
class PasswordResetTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.user = get_user_model().objects.create_user('minji', 'minji@example.com', OLD)

    def ask(self, email='minji@example.com'):
        return self.client.post(REQUEST_URL, {'email': email})

    def link(self):
        """메일에 적힌 주소에서 uid와 token을 꺼냄"""
        self.ask()
        match = re.search(r'https://shop\.example/password/reset\?uid=([^&\s]+)&token=(\S+)', mail.outbox[-1].body)
        self.assertIsNotNone(match, mail.outbox[-1].body)
        return {'uid': match[1], 'token': match[2]}

    def confirm(self, link, password=NEW, **changes):
        return self.client.post(CONFIRM_URL, {**link, 'password': password, 'password_confirm': password, **changes})

    def login(self, password):
        return self.client.post(LOGIN_URL, {'username': 'minji', 'password': password})

    def test_the_mailed_link_sets_a_new_password(self):
        link = self.link()
        self.assertEqual(mail.outbox[0].to, ['minji@example.com'])
        self.assertIn('minji', mail.outbox[0].body)
        self.assertEqual(self.confirm(link).status_code, 200)
        self.assertEqual(self.login(NEW).status_code, 200)
        self.assertEqual(self.login(OLD).status_code, 400)

    def test_the_email_can_be_typed_in_any_case(self):
        self.ask('MINJI@Example.com')
        self.assertEqual([m.to for m in mail.outbox], [['minji@example.com']])

    def test_the_answer_does_not_tell_who_is_a_member(self):
        known, unknown = self.ask(), self.ask('nobody@example.com')
        self.assertEqual((known.status_code, known.data), (unknown.status_code, unknown.data))
        self.assertEqual(len(mail.outbox), 1)
        # 다시 요청했을 때도 똑같아야 함
        known, unknown = self.ask(), self.ask('nobody@example.com')
        self.assertEqual((known.status_code, known.data), (unknown.status_code, unknown.data))

    def test_the_link_is_never_in_the_answer(self):
        with override_settings(DEBUG=True, EMAIL_BACKEND=CONSOLE), mock.patch('sys.stdout'):
            response = self.ask()
        self.assertEqual(set(response.data), {'detail', 'test_mode'})
        self.assertTrue(response.data['test_mode'])
        self.assertNotIn('token', str(response.data))

    def test_blocked_members_get_no_mail(self):
        get_user_model().objects.update(is_active=False)
        self.assertEqual(self.ask().status_code, 200)
        self.assertEqual(mail.outbox, [])

    def test_social_members_are_told_how_they_log_in(self):
        for field, label in (('google_id', '구글'), ('kakao_id', '카카오')):
            user = get_user_model()(username=field, email=f'{field}@example.com', **{field: '123'})
            user.set_unusable_password()
            user.save()
            self.ask(user.email)
            self.assertIn(label, mail.outbox[-1].body)
            self.assertNotIn('token=', mail.outbox[-1].body)

    def test_a_social_member_cannot_get_a_password_through_a_link(self):
        link = self.link()
        self.user.set_unusable_password()
        self.user.save()
        link['token'] = default_token_generator.make_token(self.user)
        self.assertEqual(self.confirm(link).status_code, 400)

    def test_a_link_works_only_once(self):
        link = self.link()
        self.confirm(link)
        response = self.confirm(link, 'third-Garden-2028')
        self.assertEqual(response.status_code, 400)
        self.assertIn('detail', response.data)
        self.assertEqual(self.login(NEW).status_code, 200)

    def test_a_link_expires_after_an_hour(self):
        link = self.link()
        now = datetime.now()
        with mock.patch.object(default_token_generator, '_now', return_value=now + timedelta(minutes=55)):
            # 링크는 아직 쓸 수 있고 비밀번호만 거절됨
            self.assertIn('password', self.confirm(link, 'short').data)
        with mock.patch.object(default_token_generator, '_now', return_value=now + timedelta(minutes=65)):
            response = self.confirm(link)
        self.assertEqual(response.status_code, 400)
        self.assertIn('detail', response.data)
        self.assertEqual(self.login(OLD).status_code, 200)

    def test_forged_links_are_rejected(self):
        link = self.link()
        other = get_user_model().objects.create_user('farmer', 'farmer@example.com', OLD)
        for change in ({'token': 'abc-def'}, {'uid': 'zz'}, {'uid': '가나'}, {'uid': 'OTk5OTk5'},
                       {'uid': urlsafe_base64_encode(b'9' * 40)},
                       {'uid': urlsafe_base64_encode(force_bytes(other.pk))}):
            response = self.confirm({**link, **change})
            self.assertEqual(response.status_code, 400, change)
            self.assertIn('detail', response.data)
        self.assertEqual(self.login(OLD).status_code, 200)

    def test_the_new_password_must_be_good(self):
        link = self.link()
        self.assertIn('password', self.confirm(link, 'minji1').data)
        self.assertIn('password_confirm', self.confirm(link, password_confirm='different').data)
        self.assertEqual(self.confirm(link).status_code, 200)

    def test_a_bad_email_is_rejected(self):
        for email in ('', 'minji'):
            self.assertIn('email', self.ask(email).data)

    def test_one_mail_a_minute_for_each_address(self):
        self.ask()
        self.assertEqual(self.ask('Minji@example.com').status_code, 429)
        self.assertEqual(len(mail.outbox), 1)

    def test_one_person_cannot_ask_for_many_addresses(self):
        codes = [self.ask(f'{n}@example.com').status_code for n in range(21)]
        self.assertEqual(codes, [200] * 20 + [429])

    @override_settings(DEBUG=False, EMAIL_BACKEND=CONSOLE)
    def test_without_a_mail_account_the_real_site_says_so(self):
        self.assertEqual(self.ask().status_code, 503)
        self.assertEqual(self.ask('nobody@example.com').status_code, 503)

    def test_when_sending_fails_it_can_be_tried_again(self):
        with mock.patch('apps.users.password_reset.send_mail', side_effect=OSError), self.assertLogs('apps.users', 'ERROR'):
            self.assertEqual(self.ask().status_code, 503)
        self.assertEqual(self.ask().status_code, 200)
        self.assertEqual(len(mail.outbox), 1)


class OldLoginTests(APITestCase):
    """비밀번호가 바뀌면 다른 기기에 남은 로그인도 끊겨야 함"""
    def setUp(self):
        cache.clear()
        self.user = get_user_model().objects.create_user('minji', 'minji@example.com', OLD)
        self.tokens = self.client.post(LOGIN_URL, {'username': 'minji', 'password': OLD}).data

    def profile(self, token):
        return self.client.get('/api/auth/profile/', HTTP_AUTHORIZATION=f'Bearer {token}').status_code

    def refresh(self, token):
        return self.client.post('/api/auth/token/refresh/', {'refresh_token': token})

    def test_logins_end_when_the_password_is_reset(self):
        self.assertEqual(self.profile(self.tokens['token']), 200)
        self.user.set_password(NEW)
        self.user.save()
        self.assertEqual(self.profile(self.tokens['token']), 401)
        self.assertEqual(self.refresh(self.tokens['refresh_token']).status_code, 401)

    def test_logins_end_when_a_member_is_blocked(self):
        get_user_model().objects.update(is_active=False)
        self.assertEqual(self.refresh(self.tokens['refresh_token']).status_code, 401)

    def test_changing_my_password_keeps_me_logged_in_here(self):
        response = self.client.post(
            '/api/auth/password/', {'current_password': OLD, 'password': NEW, 'password_confirm': NEW},
            HTTP_AUTHORIZATION=f"Bearer {self.tokens['token']}")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(self.profile(self.tokens['token']), 401)
        self.assertEqual(self.profile(response.data['token']), 200)
        self.assertEqual(self.refresh(response.data['refresh_token']).status_code, 200)
