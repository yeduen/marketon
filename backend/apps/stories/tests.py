import json
import shutil
import tempfile
from pathlib import Path

from django.db import connection
from django.test import override_settings
from django.test.utils import CaptureQueriesContext
from rest_framework.test import APITestCase

from apps.products.test_detail import picture
from apps.products.test_sellers import add_user

from .models import Story, StoryBlock

URL = '/api/stories/'


class StoryTests(APITestCase):
    def setUp(self):
        media = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, media)
        self.enterContext(override_settings(MEDIA_ROOT=media))
        self.farmer = add_user('farmer', is_seller=True, shop_name='해뜰 농장', shop_region='전남 나주시')
        self.rival = add_user('rival', is_seller=True, shop_name='옆 농장')
        self.admin = add_user('boss', is_staff=True)
        self.client.force_authenticate(self.farmer)

    def write(self, title='배꽃이 피었습니다', body=({'file': 'one'}, {'text': '새벽에 꽃을 솎았습니다.'}), **files):
        if any('file' in item for item in body):
            files.setdefault('one', picture())
        return self.client.post(URL, {'title': title, 'body': json.dumps(body), **files})

    def titles(self, **params):
        return [story['title'] for story in self.client.get(URL, params).data['results']]

    def test_visitors_read_what_a_seller_wrote(self):
        story = self.write()
        self.assertEqual(story.status_code, 201, story.data)
        self.write('겨울 준비', [{'text': '짚을 덮었습니다.'}])
        self.client.force_authenticate(None)

        newest, first = self.client.get(URL).data['results']
        self.assertEqual((newest['title'], newest['cover'], newest['excerpt']), ('겨울 준비', None, '짚을 덮었습니다.'))
        self.assertIn('/media/', first['cover'])
        self.assertEqual(first['seller'], {'id': self.farmer.pk, 'name': '해뜰 농장', 'region': '전남 나주시'})
        self.assertNotIn('body', first)
        self.assertFalse(first['can_edit'] or first['can_delete'])

        shown = self.client.get(f"{URL}{story.data['id']}/").data
        self.assertEqual([block['text'] or bool(block['image_url']) for block in shown['body']], [True, '새벽에 꽃을 솎았습니다.'])

    def test_only_sellers_with_a_shop_name_and_admins_write(self):
        for user, status in ((None, 401), (add_user('buyer'), 403), (add_user('nameless', is_seller=True), 400),
                             (self.admin, 201)):
            with self.subTest(user=user and user.username):
                self.client.force_authenticate(user)
                self.assertEqual(self.write().status_code, status)
        self.assertEqual(Story.objects.count(), 1)

    def test_a_story_needs_a_title_and_some_text(self):
        for field, response in (('title', self.write(' ')), ('title', self.write('가' * 61)),
                                ('body', self.write(body=[{'file': 'one'}])), ('body', self.write(body=[{'text': ' '}])),
                                ('body', self.client.post(URL, {'title': '제목'}))):
            self.assertEqual((response.status_code, list(response.data)), (400, [field]))
            self.assertRegex(response.data[field][0], '[가-힣]')
        self.assertEqual(Story.objects.count(), 0)

    def test_writer_edits_and_removed_photos_leave_the_disk(self):
        story = self.write().data
        photo = Path(StoryBlock.objects.exclude(image='').get().image.path)
        url = f"{URL}{story['id']}/"

        self.assertEqual(self.client.patch(url, {'title': '새 제목'}).data['title'], '새 제목')
        self.assertEqual(self.client.get(url).data['body'], story['body'])
        kept = self.client.patch(url, {'body': json.dumps([{'text': '글'}, {'id': story['body'][0]['id']}])})
        self.assertEqual([block['text'] for block in kept.data['body']], ['글', ''])
        self.assertEqual(self.client.patch(url, {'body': json.dumps([{'id': story['body'][0]['id']}])}).status_code, 400)
        self.assertTrue(photo.exists())
        with self.captureOnCommitCallbacks(execute=True):
            self.client.patch(url, {'body': json.dumps([{'text': '글만'}])})
        self.assertFalse(photo.exists())

    def test_only_the_writer_edits_and_admins_may_also_delete(self):
        url = f"{URL}{self.write().data['id']}/"
        photo = Path(StoryBlock.objects.exclude(image='').get().image.path)
        self.client.force_authenticate(self.rival)
        self.assertEqual([self.client.patch(url, {'title': '남의 글'}).status_code, self.client.delete(url).status_code], [403, 403])

        self.client.force_authenticate(self.admin)
        shown = self.client.get(url).data
        self.assertEqual((shown['can_edit'], shown['can_delete']), (False, True))
        self.assertEqual(self.client.patch(url, {'title': '관리자가 고침'}).status_code, 403)
        with self.captureOnCommitCallbacks(execute=True):
            self.assertEqual(self.client.delete(url).status_code, 204)
        self.assertEqual((Story.objects.count(), photo.exists()), (0, False))

    def test_lists_one_seller_or_mine(self):
        self.write('해뜰')
        self.client.force_authenticate(self.rival)
        self.write('옆집')

        self.assertEqual(self.titles(), ['옆집', '해뜰'])
        self.assertEqual(self.titles(mine='true'), ['옆집'])
        self.assertEqual(self.titles(seller=self.farmer.pk), ['해뜰'])
        self.assertEqual(self.titles(seller='x'), [])
        self.client.force_authenticate(None)
        self.assertEqual(self.titles(mine='true'), [])

    def test_people_who_no_longer_sell_are_left_out(self):
        story = self.write().data
        self.farmer.is_seller = False
        self.farmer.save()
        self.client.force_authenticate(None)

        self.assertEqual(self.titles(), [])
        self.assertEqual(self.client.get(f"{URL}{story['id']}/").status_code, 404)

    def test_more_stories_do_not_mean_more_queries(self):
        def queries():
            with CaptureQueriesContext(connection) as context:
                self.client.get(URL)
            return len(context)
        self.write()
        before = queries()
        self.write('둘째')
        self.assertEqual(queries(), before)
