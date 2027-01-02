from datetime import date, datetime, timedelta
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.db import DatabaseError
from django.utils import timezone

from apps.orders.models import Order
from apps.payments.tests import ORDERS_URL, PaymentTestCase
from apps.settlements.rules import SEOUL
from apps.settlements.tests import ACCOUNT, ACCOUNT_URL
from apps.users.phone import make_phone_token
from apps.users.test_consent import AGREED

from .events import notify
from .models import Notification

URL = '/api/notifications/'
UNREAD_URL = '/api/notifications/unread/'
READ_URL = '/api/notifications/read/'
PARCEL = {'status': 'shipped', 'courier': 'cj', 'tracking_number': '123456789012'}


class EventTests(PaymentTestCase):
    """무슨 일이 있을 때 누구에게 알리는지"""
    def sell(self, status=None):
        self.client.force_authenticate(self.buyer)
        self.put(self.potato, 2)
        order = Order.objects.get(pk=self.order(8000).data[0]['id'])
        if status:
            Order.objects.filter(pk=order.pk).update(status=status)
        Notification.objects.all().delete()
        return order

    def post(self, user, path, data=None):
        self.client.force_authenticate(user)
        response = self.client.post(path, data or {}, format='json')
        self.assertLess(response.status_code, 300, response.data)
        return response

    def act(self, user, order, name, **data):
        return self.post(user, f'{ORDERS_URL}{order.pk}/{name}/', data)

    def told(self):
        """알림을 받은 사람들과 제목"""
        return sorted(Notification.objects.values_list('user__username', 'title'))

    def test_each_seller_hears_about_their_own_new_order(self):
        self.put(self.potato, 2)
        self.put(self.grape, 1)
        self.order(20000)
        self.assertEqual(self.told(), [('seller', '새 주문이 들어왔습니다'), ('seller2', '새 주문이 들어왔습니다')])
        mine = Notification.objects.get(user=self.seller)
        self.assertIn('감자', mine.body)
        self.assertNotIn('포도', mine.body)
        order = Order.objects.get(seller=self.seller)
        self.assertEqual(mine.link, f'/seller/orders?order={order.order_number}')

    def test_no_one_hears_about_an_order_until_it_is_paid(self):
        self.put(self.potato, 1)
        self.toss.troubles = ['timeout']
        self.assertEqual(self.order(4000).status_code, 503)
        self.assertEqual(self.told(), [])
        # 나중에 결제가 확인되면 한 번만 알림
        for _ in range(2):
            self.client.get(ORDERS_URL)
        self.assertEqual(self.told(), [('seller', '새 주문이 들어왔습니다')])

    def test_no_one_hears_about_a_refused_payment(self):
        self.put(self.potato, 1)
        self.toss.troubles = [(400, 'REJECT_CARD_PAYMENT')]
        self.assertEqual(self.order(4000).status_code, 400)
        self.assertEqual(self.told(), [])

    def test_buyer_hears_when_it_is_sent_and_when_it_arrives(self):
        order = self.sell()
        self.act(self.seller, order, 'status', status='preparing')
        self.assertEqual(self.told(), [])
        self.act(self.seller, order, 'status', **PARCEL)
        sent = Notification.objects.get()
        self.assertEqual((sent.user, sent.title), (self.buyer, '상품을 보냈습니다'))
        self.assertIn('CJ대한통운 123456789012', sent.body)
        self.assertEqual(sent.link, f'/my/orders?order={order.order_number}')
        self.act(self.seller, order, 'status', status='delivered')
        self.assertEqual(self.told(), [('buyer', '배송이 끝났습니다'), ('buyer', '상품을 보냈습니다')])

    def test_the_other_side_hears_about_a_cancellation(self):
        for user, told in ((self.buyer, ['seller']), (self.seller, ['buyer']), (self.admin, ['buyer', 'seller'])):
            order = self.sell()
            self.act(user, order, 'cancel')
            self.assertEqual(self.told(), [(name, '주문이 취소되었습니다') for name in told])

    def ask_refund(self, order):
        from apps.refunds.services import request_refund
        order.refresh_from_db()
        request_refund(order, 'missing', '오지 않았습니다.', [])

    def test_seller_hears_about_a_refund_request(self):
        order = self.sell('shipped')
        self.ask_refund(order)
        self.assertEqual(self.told(), [('seller', '환불 신청이 들어왔습니다')])

    def test_admins_hear_when_a_seller_objects(self):
        order = self.sell('shipped')
        self.ask_refund(order)
        Notification.objects.all().delete()
        self.act(self.seller, order, 'refund/object', opinion='제대로 보냈습니다.')
        self.assertEqual(self.told(), [('boss', '판매자가 환불에 반대했습니다')])

    def test_both_sides_hear_the_refund_decision(self):
        for user, name, data, told in (
                (self.seller, 'approve', {'amount': 3000}, [('buyer', '환불이 승인되었습니다')]),
                (self.admin, 'approve', {'amount': 8000},
                 [('buyer', '환불이 승인되었습니다'), ('seller', '환불이 승인되었습니다')]),
                (self.admin, 'reject', {'reason': '사진과 다릅니다.'},
                 [('buyer', '환불이 거절되었습니다'), ('seller', '환불이 거절되었습니다')])):
            get_user_model().objects.filter(pk=self.seller.pk).update(shipping_fee=0)
            self.potato.stock = 5
            self.potato.save()
            order = self.sell('shipped')
            self.ask_refund(order)
            Notification.objects.all().delete()
            self.act(user, order, f'refund/{name}', **data)
            self.assertEqual(self.told(), told)
        self.assertIn('사진과 다릅니다.', Notification.objects.first().body)

    def test_seller_hears_when_money_is_sent(self):
        order = self.sell('delivered')
        Order.objects.filter(pk=order.pk).update(delivered_at=datetime(2027, 1, 4, 12, tzinfo=SEOUL))
        self.client.force_authenticate(self.seller)
        self.client.put(ACCOUNT_URL, ACCOUNT, format='json')
        with patch('apps.settlements.rules.today', return_value=date(2027, 1, 7)):
            self.post(self.admin, '/api/settlements/', {'seller': self.seller.pk, 'amount': 7200})
        self.assertEqual(self.told(), [('seller', '정산금을 보냈습니다')])
        self.assertIn('7,200원', Notification.objects.get().body)

    def test_admins_hear_about_seller_applications_and_the_applicant_hears_the_approval(self):
        for number, kind in enumerate(('buyer', 'seller')):
            self.post(None, '/api/auth/register/', {
                'member_type': kind, 'username': f'new_{kind}', 'email': f'new{number}@example.com',
                'password': 'green-Farm-2027', 'password_confirm': 'green-Farm-2027',
                'phone_token': make_phone_token(f'0109999000{number}'),
                'postal_code': '58217', 'address': '전남 나주시 시청길 22', 'address_detail': '', **AGREED})
        self.assertEqual(self.told(), [('boss', '판매자 신청이 들어왔습니다')])
        self.assertEqual(Notification.objects.get().link, '/admin/sellers')
        Notification.objects.all().delete()

        applicant = get_user_model().objects.get(username='new_seller')
        self.client.force_authenticate(self.admin)
        for _ in range(2):
            self.client.patch(f'/api/auth/users/{applicant.pk}/', {'is_seller': True}, format='json')
        self.assertEqual(self.told(), [('new_seller', '판매자로 승인되었습니다')])

    def test_a_failed_notification_does_not_undo_the_order(self):
        order = self.sell()
        with patch.object(Notification.objects, 'bulk_create', side_effect=DatabaseError), \
                self.assertLogs('apps.notifications', 'ERROR'):
            self.act(self.buyer, order, 'cancel')
        order.refresh_from_db()
        self.assertEqual(order.status, 'cancelled')

    def test_people_who_left_are_skipped(self):
        order = self.sell()
        Order.objects.filter(pk=order.pk).update(seller=None)
        self.act(self.buyer, order, 'cancel')
        self.assertEqual(self.told(), [])


class NotificationApiTests(PaymentTestCase):
    def tell(self, user, title='소식', **fields):
        notify([user], 'received', title, '내용', '/my/orders', actor=None)
        made = Notification.objects.latest('id')
        Notification.objects.filter(pk=made.pk).update(**fields)
        return made

    def test_login_is_required(self):
        self.client.force_authenticate(None)
        self.assertEqual(self.client.get(URL).status_code, 401)
        self.assertEqual(self.client.get(UNREAD_URL).status_code, 401)
        self.assertEqual(self.client.post(READ_URL).status_code, 401)

    def test_lists_only_mine_with_the_newest_first(self):
        self.tell(self.buyer, '첫째')
        self.tell(self.buyer, '둘째')
        self.tell(self.seller, '남의 것')
        data = self.client.get(URL).data
        self.assertEqual(data['count'], 2)
        self.assertEqual([n['title'] for n in data['results']], ['둘째', '첫째'])
        self.assertEqual(set(data['results'][0]), {'id', 'kind', 'title', 'body', 'link', 'is_read', 'created_at'})

    def test_reads_one_or_all_of_mine(self):
        first = self.tell(self.buyer)
        self.tell(self.buyer)
        other = self.tell(self.seller)
        self.assertEqual(self.client.get(UNREAD_URL).data, {'unread': 2})
        self.assertEqual(self.client.post(READ_URL, {'id': first.pk}).data, {'unread': 1})
        self.assertEqual(self.client.post(READ_URL, {'id': other.pk}).data, {'unread': 1})
        self.assertEqual(self.client.post(READ_URL).data, {'unread': 0})
        self.assertTrue(all(n['is_read'] for n in self.client.get(URL).data['results']))
        self.assertFalse(Notification.objects.get(pk=other.pk).is_read)

    def test_a_bad_id_reads_nothing(self):
        self.tell(self.buyer)
        for bad in ('abc', '', '99999999999999999999999'):
            self.assertEqual(self.client.post(READ_URL, {'id': bad}, format='json').status_code, 400)
        self.assertEqual(self.client.get(UNREAD_URL).data, {'unread': 1})

    def test_old_ones_are_removed(self):
        self.tell(self.buyer, '오래된 것', created_at=timezone.now() - timedelta(days=91))
        self.tell(self.buyer, '석 달 안의 것', created_at=timezone.now() - timedelta(days=89))
        self.tell(self.buyer, '새 것')
        self.assertEqual([n['title'] for n in self.client.get(URL).data['results']], ['새 것', '석 달 안의 것'])
        self.assertEqual(Notification.objects.count(), 2)


class OneOrderTests(PaymentTestCase):
    """알림의 링크는 주문 하나만 골라 보여줌"""
    def test_finds_one_order_among_those_i_may_see(self):
        self.put(self.potato, 1)
        self.put(self.grape, 1)
        wanted, other = [o['order_number'] for o in self.order(16000).data]
        for user, url in ((self.buyer, ORDERS_URL), (self.seller, f'{ORDERS_URL}received/')):
            self.client.force_authenticate(user)
            data = self.client.get(url, {'order': wanted}).data
            self.assertEqual([o['order_number'] for o in data['results']], [wanted])
        self.assertEqual(self.client.get(f'{ORDERS_URL}received/', {'order': other}).data['count'], 0)
