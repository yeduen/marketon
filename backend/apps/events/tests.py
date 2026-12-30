import json
import shutil
import tempfile
from datetime import date
from pathlib import Path
from unittest.mock import patch

from django.test import override_settings
from rest_framework.test import APITestCase

from apps.products.test_detail import picture
from apps.products.test_sellers import add_user

from .models import Event, EventBlock

URL = '/api/events/'


class EventTests(APITestCase):
    def setUp(self):
        media = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, media)
        self.enterContext(override_settings(MEDIA_ROOT=media))
        self.today = self.enterContext(patch('apps.events.models.today', return_value=date(2027, 1, 10)))
        self.admin = add_user('boss', is_staff=True)
        self.client.force_authenticate(self.admin)

    def add(self, title='설 선물전', starts_on='2027-01-10', ends_on='2027-01-20', body=({'text': '배송비를 받지 않습니다.'},), **files):
        return self.client.post(URL, {
            'title': title, 'starts_on': starts_on, 'ends_on': ends_on, 'body': json.dumps(body), **files})

    def shown(self):
        return [(event['title'], event['status']) for event in self.client.get(URL).data['results']]

    def test_visitors_see_events_from_the_first_day_to_after_the_last(self):
        event = self.add()
        self.assertEqual(event.status_code, 201, event.data)
        url = f"{URL}{event.data['id']}/"
        self.client.force_authenticate(None)
        for day, status in ((9, None), (10, 'ongoing'), (20, 'ongoing'), (21, 'ended')):
            with self.subTest(day=day):
                self.today.return_value = date(2027, 1, day)
                self.assertEqual(self.shown(), [('설 선물전', status)] if status else [])
                self.assertEqual(self.client.get(url).status_code, 200 if status else 404)
        shown = self.client.get(url).data
        self.assertEqual([block['text'] for block in shown['body']], ['배송비를 받지 않습니다.'])
        self.assertEqual((shown['starts_on'], shown['ends_on']), ('2027-01-10', '2027-01-20'))

    def test_ended_events_come_last_and_admins_also_see_coming_ones(self):
        self.add('지난 이벤트', '2027-01-01', '2027-01-05')
        self.add('오래 하는 이벤트', '2026-12-01', '')
        self.add('요즘 이벤트')
        self.add('다음 이벤트', '2027-02-01', '2027-02-05')
        now = [('요즘 이벤트', 'ongoing'), ('오래 하는 이벤트', 'ongoing'), ('지난 이벤트', 'ended')]
        self.assertEqual(self.shown(), [('다음 이벤트', 'upcoming')] + now)
        self.client.force_authenticate(add_user('seller', is_seller=True, shop_name='농장'))
        self.assertEqual(self.shown(), now)

    def test_only_admins_write(self):
        url = f"{URL}{self.add().data['id']}/"
        for user, status in ((None, 401), (add_user('seller', is_seller=True, shop_name='농장'), 403)):
            self.client.force_authenticate(user)
            self.assertEqual([self.add().status_code, self.client.patch(url, {'title': '바꿈'}).status_code,
                              self.client.delete(url).status_code], [status] * 3)
        self.assertEqual(Event.objects.get().title, '설 선물전')

    def test_what_an_event_needs(self):
        for field, response in (
                ('title', self.add(' ')), ('starts_on', self.add(starts_on='')), ('starts_on', self.add(starts_on='내일')),
                ('ends_on', self.add(ends_on='2027-01-09')), ('ends_on', self.add(ends_on='x')),
                ('body', self.add(body=[])), ('body', self.add(body=[{'text': ' '}]))):
            with self.subTest(field=field, data=str(response.data)):
                self.assertEqual((response.status_code, list(response.data)), (400, [field]))
                self.assertRegex(response.data[field][0], '[가-힣]')
        self.assertEqual(Event.objects.count(), 0)
        # 포스터 한 장만 올려도 됨
        poster = self.add(body=[{'file': 'one'}], one=picture())
        self.assertEqual((poster.status_code, poster.data['excerpt']), (201, ''))
        self.assertIn('/media/', poster.data['cover'])

    def test_editing_one_date_is_checked_against_the_other(self):
        url = f"{URL}{self.add().data['id']}/"
        self.assertEqual(self.client.patch(url, {'starts_on': '2027-01-21'}).status_code, 400)
        self.assertIsNone(self.client.patch(url, {'ends_on': ''}).data['ends_on'])
        self.assertEqual(self.client.patch(url, {'starts_on': '2027-01-21'}).data['status'], 'upcoming')

    def test_deleting_removes_the_photo_files(self):
        url = f"{URL}{self.add(body=[{'file': 'one'}], one=picture()).data['id']}/"
        photo = Path(EventBlock.objects.get().image.path)
        self.assertTrue(photo.exists())
        with self.captureOnCommitCallbacks(execute=True):
            self.assertEqual(self.client.delete(url).status_code, 204)
        self.assertEqual((Event.objects.count(), photo.exists()), (0, False))
