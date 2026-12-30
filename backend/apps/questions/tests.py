from django.contrib.auth import get_user_model
from django.db import connection
from django.test.utils import CaptureQueriesContext
from rest_framework.test import APITestCase

from apps.notifications.models import Notification
from apps.products.models import Product

from .models import MAX_WAITING, Question

URL = '/api/questions/'


class QuestionTests(APITestCase):
    def setUp(self):
        users = get_user_model().objects
        self.buyer = users.create_user('buyer', 'buyer@example.com')
        self.other = users.create_user('other', 'other@example.com')
        self.seller = users.create_user('seller', 'seller@example.com', is_seller=True, shop_name='해뜰 농장')
        self.seller2 = users.create_user('seller2', 'seller2@example.com', is_seller=True, shop_name='푸른 농장')
        self.admin = users.create_user('boss', 'boss@example.com', is_staff=True)
        self.potato = Product.objects.create(
            name='감자', description='-', price=4000, category='채소', stock=5, created_by=self.seller)

    def ask(self, user=None, **data):
        self.client.force_authenticate(user or self.buyer)
        return self.client.post(URL, {'product': self.potato.pk, 'body': '언제 캔 감자인가요?', **data})

    def answer(self, question, user=None, answer='어제 캤습니다.'):
        self.client.force_authenticate(user or self.seller)
        return self.client.post(f'{URL}{question}/answer/', {'answer': answer})

    def see(self, url=URL, user=None, **params):
        self.client.force_authenticate(user)
        return self.client.get(url, params)

    def test_member_asks_and_anyone_can_read_it(self):
        self.assertEqual(self.ask().status_code, 201)
        response = self.see(product=self.potato.pk)
        self.assertEqual((response.status_code, response.data['count']), (200, 1))
        question = response.data['results'][0]
        self.assertEqual((question['body'], question['answer'], question['writer']), ('언제 캔 감자인가요?', '', 'bu***'))
        self.assertEqual((question['is_secret'], question['is_hidden']), (False, False))
        self.client.force_authenticate(None)
        self.assertEqual(self.client.post(URL, {}).status_code, 401)

    def test_secret_question_is_sent_only_to_writer_seller_and_admin(self):
        question = self.ask(body='비밀 질문', is_secret=True).data['id']
        self.answer(question, answer='비밀 답변')
        for user in (None, self.other, self.seller2):
            response = self.see(user=user, product=self.potato.pk)
            self.assertNotIn('비밀', response.content.decode())
            item = response.data['results'][0]
            # 답을 받았는지는 보여줌
            self.assertEqual((item['is_hidden'], item['body'], item['answer'], bool(item['answered_at'])), (True, '', '', True))
        for user in (self.buyer, self.seller, self.admin):
            item = self.see(user=user, product=self.potato.pk).data['results'][0]
            self.assertEqual((item['is_hidden'], item['body'], item['answer']), (False, '비밀 질문', '비밀 답변'))

    def test_bad_input_is_explained(self):
        hidden = Product.objects.create(
            name='무', description='-', price=1, category='채소', stock=5, created_by=self.seller, is_active=False)
        for changes, field in (({'body': ' '}, 'body'), ({'body': '가' * 1001}, 'body'), ({'product': 999}, 'product'),
                               ({'product': hidden.pk}, 'product')):
            response = self.ask(**changes)
            self.assertEqual((response.status_code, list(response.data)), (400, [field]))
        # 자기 상품에는 묻지 않음
        self.assertEqual(self.ask(self.seller).status_code, 400)
        self.assertEqual(Question.objects.count(), 0)

    def test_member_cannot_write_the_answer(self):
        self.ask(answer='네', answered_at='2026-01-01')
        question = Question.objects.get()
        self.assertEqual((question.answer, question.answered_at), ('', None))

    def test_too_many_waiting_questions_are_refused(self):
        Question.objects.bulk_create(
            [Question(user=self.buyer, product=self.potato, body='?') for _ in range(MAX_WAITING)])
        self.assertEqual(self.ask().status_code, 400)
        self.answer(Question.objects.first().pk)
        self.assertEqual(self.ask().status_code, 201)

    def test_only_the_seller_answers_and_both_are_told(self):
        question = self.ask().data['id']
        note = Notification.objects.get(user=self.seller)
        self.assertEqual((note.kind, note.link), ('question', '/seller/questions'))
        for user in (self.buyer, self.seller2, self.admin):
            self.assertEqual(self.answer(question, user).status_code, 403)
        self.assertEqual(self.answer(question, answer=' ').status_code, 400)
        self.assertEqual(self.answer(question).data['answer'], '어제 캤습니다.')
        self.assertEqual(self.answer(question, answer='그제 캤습니다.').data['answer'], '그제 캤습니다.')
        # 고친 것까지 알리지는 않음
        note = Notification.objects.get(user=self.buyer)
        self.assertEqual((note.kind, note.link), ('question', '/my/questions'))

    def test_only_writer_or_admin_deletes(self):
        question = self.ask().data['id']
        for user in (self.other, self.seller):
            self.client.force_authenticate(user)
            self.assertEqual(self.client.delete(f'{URL}{question}/').status_code, 403)
        self.client.force_authenticate(self.buyer)
        self.assertEqual(self.client.delete(f'{URL}{question}/').status_code, 204)
        self.assertFalse(Notification.objects.filter(user=self.buyer).exists())

        question = self.ask().data['id']
        self.client.force_authenticate(self.admin)
        self.assertEqual(self.client.delete(f'{URL}{question}/').status_code, 204)
        self.assertEqual(Notification.objects.get(user=self.buyer).link, '/my/inquiries')

    def test_list_needs_a_product_people_can_see(self):
        self.ask()
        self.assertEqual((self.see().data['count'], self.see(product='x').data['count']), (0, 0))
        Product.objects.update(is_active=False)
        self.assertEqual(self.see(product=self.potato.pk).data['count'], 0)
        self.assertEqual(self.see(product=self.potato.pk, user=self.seller).data['count'], 1)

    def test_my_questions_and_received_questions(self):
        answered, waiting = self.ask().data['id'], self.ask(is_secret=True).data['id']
        self.answer(answered)

        def ids(name, user, **params):
            return [item['id'] for item in self.see(f'{URL}{name}/', user, **params).data['results']]
        self.assertEqual((ids('mine', self.buyer), ids('mine', self.other)), ([waiting, answered], []))
        self.assertEqual(ids('received', self.seller), [waiting, answered])
        self.assertEqual(ids('received', self.seller, waiting='true'), [waiting])
        self.assertEqual((ids('received', self.seller2), ids('received', self.buyer)), ([], []))
        self.assertEqual(ids('received', self.admin), [waiting, answered])
        item = self.see(URL + 'received/', self.seller).data['results'][0]
        self.assertEqual((item['product_name'], item['can_answer'], item['can_delete']), ('감자', True, False))
        self.assertEqual([self.see(URL + name).status_code for name in ('mine/', 'received/')], [401, 401])

    def test_seller_home_counts_waiting_questions(self):
        self.answer(self.ask().data['id'])
        self.ask()

        def count(user):
            return self.see('/api/orders/summary/', user).data['questions']
        self.assertEqual((count(self.seller), count(self.seller2), count(self.admin)), (1, 0, 1))
        # 탈퇴한 판매자에게 남은 문의는 답할 사람이 없음
        get_user_model().objects.filter(pk=self.seller.pk).update(is_active=False)
        self.assertEqual(count(self.admin), 0)

    def test_more_questions_do_not_mean_more_queries(self):
        def queries(url, user, **params):
            self.client.force_authenticate(user)
            with CaptureQueriesContext(connection) as context:
                self.client.get(url, params)
            return len(context)
        calls = ((URL, self.other, {'product': self.potato.pk}), (URL + 'mine/', self.buyer, {}),
                 (URL + 'received/', self.seller, {}))
        self.ask()
        before = [queries(url, user, **params) for url, user, params in calls]
        for _ in range(3):
            self.ask()
        self.assertEqual([queries(url, user, **params) for url, user, params in calls], before)
