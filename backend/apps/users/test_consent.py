import re
from datetime import timedelta

from django.conf import settings
from django.contrib.auth import get_user_model
from django.test import SimpleTestCase
from django.utils import timezone
from rest_framework.test import APITestCase

from .consent import LEGAL_VERSION
from .models import Consent
from .phone import make_phone_token
from .social import make_signup_token

CONSENTS_URL = '/api/auth/consents/'
PROFILE_URL = '/api/auth/profile/'
AGREED = {'agree_age': True, 'agree_terms': True, 'agree_privacy': True, 'legal_version': LEGAL_VERSION}
INFO = {
    'member_type': 'buyer', 'postal_code': '58217', 'address': '전남 나주시 시청길 22', 'address_detail': ''}


def recorded(user):
    return sorted(user.consents.values_list('kind', 'version', 'agreed'))


REQUIRED = [('age', LEGAL_VERSION, True), ('privacy', LEGAL_VERSION, True), ('terms', LEGAL_VERSION, True)]


class RegisterConsentTests(APITestCase):
    def register(self, **changes):
        return self.client.post('/api/auth/register/', {
            **INFO, 'username': 'newbie', 'email': 'newbie@example.com', 'phone_token': make_phone_token('01012345678'),
            'password': 'green-Farm-2027', 'password_confirm': 'green-Farm-2027', **AGREED, **changes}, format='json')

    def test_records_what_was_agreed_to(self):
        response = self.register()

        self.assertEqual(response.status_code, 201, response.data)
        self.assertIs(response.data['user']['needs_consent'], False)
        self.assertEqual(recorded(get_user_model().objects.get()), REQUIRED)

    def test_marketing_is_a_choice(self):
        self.register(agree_marketing=True)

        self.assertIn(('marketing', LEGAL_VERSION, True), recorded(get_user_model().objects.get()))

    def test_cannot_join_without_the_required_ones(self):
        for field in ('agree_age', 'agree_terms', 'agree_privacy'):
            with self.subTest(field=field):
                response = self.register(**{field: False})
                self.assertEqual((response.status_code, list(response.data)), (400, [field]))
        self.assertFalse(get_user_model().objects.exists())

    def test_must_have_seen_the_current_text(self):
        response = self.register(legal_version='2020-01-01')

        self.assertEqual((response.status_code, list(response.data)), (400, ['legal_version']))
        self.assertIn('새로고침', response.data['legal_version'][0])

    def test_social_members_agree_too(self):
        data = {
            **INFO, 'phone_token': make_phone_token('01012345678'),
            'signup_token': make_signup_token('google', {'id': 'g1', 'email': 'g@example.com', 'name': '김농부'})}

        response = self.client.post('/api/auth/google/register/', data, format='json')
        self.assertEqual(response.status_code, 400)
        self.assertCountEqual(response.data, AGREED)

        self.assertEqual(
            self.client.post('/api/auth/google/register/', {**data, **AGREED}, format='json').status_code, 201)
        self.assertEqual(recorded(get_user_model().objects.get()), REQUIRED)


class MemberConsentTests(APITestCase):
    """동의받기 전에 가입했거나, 약관이 바뀐 회원"""
    def setUp(self):
        self.user = get_user_model().objects.create_user('old', 'old@example.com', 'green-Farm-2027')
        self.client.force_authenticate(self.user)

    def needs_consent(self):
        return self.client.get(PROFILE_URL).data['needs_consent']

    def test_is_asked_once(self):
        login = self.client.post('/api/auth/login/', {'username': 'old', 'password': 'green-Farm-2027'})
        self.assertIs(login.data['user']['needs_consent'], True)
        self.assertIs(self.needs_consent(), True)

        response = self.client.post(CONSENTS_URL, AGREED, format='json')

        self.assertEqual(response.status_code, 200, response.data)
        self.assertIs(self.needs_consent(), False)
        self.assertEqual(recorded(self.user), REQUIRED)

    def test_is_asked_again_when_the_text_changes(self):
        for kind in ('age', 'terms', 'privacy'):
            self.user.consents.create(kind=kind, version='2020-01-01', agreed=True)

        self.assertIs(self.needs_consent(), True)

    def test_must_agree_to_all_required_ones(self):
        response = self.client.post(CONSENTS_URL, {**AGREED, 'agree_privacy': False}, format='json')

        self.assertEqual((response.status_code, list(response.data)), (400, ['agree_privacy']))
        self.assertIs(self.needs_consent(), True)
        self.assertFalse(Consent.objects.exists())

    def test_marketing_can_be_turned_on_and_off_and_every_change_is_kept(self):
        self.assertEqual(
            self.client.get(PROFILE_URL).data['marketing'], {'agreed': False, 'changed_at': None})

        for agreed in (True, True, False):
            response = self.client.patch(CONSENTS_URL, {'agree_marketing': agreed}, format='json')
            self.assertEqual((response.status_code, response.data['agreed']), (200, agreed))

        self.assertEqual(recorded(self.user), [('marketing', LEGAL_VERSION, False), ('marketing', LEGAL_VERSION, True)])
        marketing = self.client.get(PROFILE_URL).data['marketing']
        self.assertIs(marketing['agreed'], False)
        self.assertLess(timezone.now() - marketing['changed_at'], timedelta(minutes=1))

    def test_agreeing_again_keeps_the_marketing_choice(self):
        self.client.patch(CONSENTS_URL, {'agree_marketing': True}, format='json')
        self.client.post(CONSENTS_URL, AGREED, format='json')

        self.assertIs(self.client.get(PROFILE_URL).data['marketing']['agreed'], True)

    def test_marketing_must_be_yes_or_no(self):
        self.assertEqual(self.client.patch(CONSENTS_URL, {}, format='json').status_code, 400)

    def test_login_is_required(self):
        self.client.force_authenticate(None)

        self.assertEqual(self.client.post(CONSENTS_URL, AGREED, format='json').status_code, 401)
        self.assertEqual(self.client.patch(CONSENTS_URL, {'agree_marketing': True}, format='json').status_code, 401)


class LegalVersionTests(SimpleTestCase):
    def test_the_screen_shows_the_version_we_record(self):
        source = (settings.BASE_DIR.parent / 'frontend/src/legal/version.ts').read_text(encoding='utf-8')

        self.assertEqual(re.findall(r"LEGAL_VERSION = '([^']+)'", source), [LEGAL_VERSION])
