from django.contrib.auth import get_user_model
from rest_framework.test import APITestCase

from apps.notifications.models import Notification
from apps.orders.models import Order

from .models import MAX_WAITING, Inquiry

URL = '/api/support/inquiries/'
ALL_URL = '/api/support/inquiries/all/'


class InquiryTests(APITestCase):
    def setUp(self):
        users = get_user_model().objects
        self.buyer = users.create_user('buyer', 'buyer@example.com')
        self.seller = users.create_user('seller', 'seller@example.com', is_seller=True)
        self.other = users.create_user('other', 'other@example.com')
        self.admin = users.create_user('boss', 'boss@example.com', is_staff=True)
        self.order = Order.objects.create(
            buyer=self.buyer, seller=self.seller, recipient='김구매', phone='01011112222', postal_code='58217',
            address='전남 나주시', shipping_fee=0, total_price=4000)

    def ask(self, user, **changes):
        self.client.force_authenticate(user)
        return self.client.post(URL, {'kind': 'refund', 'body': '상자가 젖어 있었습니다.', **changes}, format='json')

    def answer(self, user, inquiry_id, text='확인하고 환불했습니다.'):
        self.client.force_authenticate(user)
        return self.client.post(f'{URL}{inquiry_id}/answer/', {'answer': text}, format='json')

    def see(self, user, url=URL, **params):
        self.client.force_authenticate(user)
        return self.client.get(url, params)

    def test_must_be_logged_in(self):
        for response in (self.see(None), self.see(None, ALL_URL), self.ask(None), self.answer(None, 1)):
            self.assertEqual(response.status_code, 401)

    def test_only_the_member_and_admins_see_an_inquiry(self):
        response = self.ask(self.buyer, order=self.order.order_number)
        self.assertEqual(response.status_code, 201, response.data)
        self.assertEqual(
            (response.data['kind_label'], response.data['body'], response.data['order'], response.data['answer']),
            ('취소·환불', '상자가 젖어 있었습니다.', self.order.order_number, ''))
        self.assertNotIn('member', response.data)

        self.assertEqual(self.see(self.buyer).data['results'], [response.data])
        for user in (self.seller, self.other, self.admin):
            self.assertEqual(self.see(user).data['count'], 0)
        for user in (self.buyer, self.seller):
            self.assertEqual(self.see(user, ALL_URL).status_code, 403)
        self.assertEqual(self.see(self.admin, ALL_URL).data['results'][0]['member'], 'buyer')

    def test_wrong_inquiries_are_refused(self):
        for changes in ({'kind': 'x'}, {'kind': ''}, {'body': ' '}, {'body': '가' * 2001}, {'order': 'no-such-order'}):
            with self.subTest(changes=changes):
                response = self.ask(self.buyer, **changes)
                self.assertEqual((response.status_code, list(response.data)), (400, list(changes)))
        self.assertFalse(Inquiry.objects.exists())

    def test_order_must_be_one_the_member_bought_or_sold(self):
        number = self.order.order_number
        self.assertEqual(self.ask(self.seller, order=number).status_code, 201)
        self.assertEqual(self.ask(self.other, order=number).status_code, 400)

    def test_member_cannot_write_the_answer(self):
        self.assertEqual(self.ask(self.buyer, answer='네', member='other').data['answer'], '')
        self.assertEqual(Inquiry.objects.get().user, self.buyer)
        self.assertEqual(self.answer(self.buyer, Inquiry.objects.get().pk).status_code, 403)

    def test_too_many_waiting_inquiries(self):
        for _ in range(MAX_WAITING):
            self.assertEqual(self.ask(self.buyer).status_code, 201)
        self.assertEqual(self.ask(self.buyer).status_code, 400)
        self.assertEqual(self.ask(self.other).status_code, 201)
        self.answer(self.admin, Inquiry.objects.filter(user=self.buyer).first().pk)
        self.assertEqual(self.ask(self.buyer).status_code, 201)

    def test_admin_answers_and_can_correct_the_answer(self):
        inquiry_id = self.ask(self.buyer).data['id']
        self.assertEqual(self.answer(self.admin, inquiry_id, ' ').status_code, 400)

        response = self.answer(self.admin, inquiry_id)
        self.assertEqual((response.status_code, response.data['member']), (200, 'buyer'))
        self.assertIsNotNone(response.data['answered_at'])
        self.answer(self.admin, inquiry_id, '고친 답변')
        self.assertEqual(self.see(self.buyer).data['results'][0]['answer'], '고친 답변')
        self.assertEqual(self.answer(self.admin, 99999).status_code, 404)

    def test_admin_sees_the_longest_waiting_first(self):
        first, second, third = (self.ask(user).data['id'] for user in (self.buyer, self.other, self.seller))
        self.answer(self.admin, second)

        def ids(**params):
            return [item['id'] for item in self.see(self.admin, ALL_URL, **params).data['results']]

        self.assertEqual(ids(), [first, third])
        self.assertEqual(ids(answered='true'), [second])

    def test_admins_hear_about_a_question_and_the_member_about_the_answer(self):
        inquiry_id = self.ask(self.buyer).data['id']
        told = Notification.objects.get()
        self.assertEqual((told.user, told.kind, told.link), (self.admin, 'inquiry', '/admin/inquiries'))
        # 관리자의 알림은 회원이 탈퇴해도 남으므로 내용을 옮겨 적지 않음
        self.assertNotIn('젖어', told.body)

        Notification.objects.all().delete()
        self.answer(self.admin, inquiry_id)
        told = Notification.objects.get()
        self.assertEqual((told.user, told.link), (self.buyer, '/my/inquiries'))
