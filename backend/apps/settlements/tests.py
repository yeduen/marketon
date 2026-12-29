from datetime import date, datetime
from unittest.mock import patch
from zoneinfo import ZoneInfo

from django.contrib.auth import get_user_model
from django.test import SimpleTestCase, override_settings

from apps.orders.models import Order
from apps.payments.tests import PaymentTestCase

from .models import PayoutAccount, Settlement
from .rules import commission_for, payable_on

MINE_URL = '/api/settlements/'
ACCOUNT_URL = '/api/settlements/account/'
DUE_URL = '/api/settlements/due/'
HOLD_URL = '/api/settlements/hold/'
ACCOUNT = {'bank': '농협은행', 'holder': '김농부', 'number': '302-1234-5678-91'}
SEOUL = ZoneInfo('Asia/Seoul')


class RuleTests(SimpleTestCase):
    def test_commission_is_ten_percent_rounded_down(self):
        self.assertEqual([commission_for(price) for price in (0, 9, 10000, 12345)], [0, 0, 1000, 1234])

    def test_payable_three_business_days_after_delivery(self):
        # 2027-01-04는 월요일
        for delivered, payable in ((4, 7), (6, 11), (8, 13), (9, 13), (10, 13)):
            self.assertEqual(payable_on(date(2027, 1, delivered)), date(2027, 1, payable))


class SettlementTests(PaymentTestCase):
    def setUp(self):
        super().setUp()
        get_user_model().objects.filter(pk=self.seller.pk).update(shipping_fee=3000)
        # 2027-01-07 목요일. 월요일에 배송 완료된 주문부터 정산할 수 있음
        patcher = patch('apps.settlements.rules.today', return_value=date(2027, 1, 7))
        patcher.start()
        self.addCleanup(patcher.stop)

    def sell(self, product, quantity, total, delivered=None):
        """결제까지 마친 주문. delivered는 배송이 끝난 1월의 날짜"""
        self.client.force_authenticate(self.buyer)
        self.put(product, quantity)
        order = Order.objects.get(pk=self.order(total).data[0]['id'])
        if delivered:
            Order.objects.filter(pk=order.pk).update(
                status='delivered', delivered_at=datetime(2027, 1, delivered, 23, 30, tzinfo=SEOUL))
        return order

    def get(self, user, url):
        self.client.force_authenticate(user)
        return self.client.get(url)

    def save_account(self, user, **changes):
        self.client.force_authenticate(user)
        return self.client.put(ACCOUNT_URL, {**ACCOUNT, **changes}, format='json')

    def pay_out(self, amount, user=None, seller=None):
        self.client.force_authenticate(user or self.admin)
        return self.client.post(MINE_URL, {'seller': (seller or self.seller).pk, 'amount': amount}, format='json')

    def hold(self, order, held, user=None):
        self.client.force_authenticate(user or self.admin)
        return self.client.post(HOLD_URL, {'order': order.pk, 'held': held}, format='json')

    def test_who_can_use_what(self):
        self.client.force_authenticate(None)
        for url in (MINE_URL, ACCOUNT_URL, DUE_URL):
            self.assertEqual(self.client.get(url).status_code, 401)
        self.assertEqual(self.get(self.buyer, MINE_URL).status_code, 403)
        self.assertEqual(self.save_account(self.buyer).status_code, 403)
        self.assertEqual(self.get(self.seller, DUE_URL).status_code, 403)
        order = self.sell(self.potato, 1, 7000, delivered=4)
        self.save_account(self.seller)
        self.assertEqual(self.pay_out(6600, user=self.seller).status_code, 403)
        self.assertEqual(self.hold(order, True, user=self.seller).status_code, 403)

    def test_delivering_records_when(self):
        order = self.sell(self.potato, 1, 7000)
        self.client.force_authenticate(self.seller)
        for data in ({'status': 'preparing'}, {'status': 'shipped', 'courier': 'direct'}, {'status': 'delivered'}):
            self.assertIsNone(Order.objects.get(pk=order.pk).delivered_at)
            self.client.post(f'/api/orders/{order.pk}/status/', data, format='json')
        self.assertIsNotNone(Order.objects.get(pk=order.pk).delivered_at)

    def test_seller_sees_each_stage(self):
        # 상품 4000원에서 400원을 떼고, 배송비 3000원은 그대로 더해 6600원
        self.sell(self.potato, 1, 7000)
        self.sell(self.potato, 1, 7000, delivered=5)
        self.sell(self.potato, 1, 7000, delivered=4)
        self.hold(self.sell(self.potato, 1, 7000, delivered=4), True)
        self.sell(self.grape, 1, 12000, delivered=4)
        cancelled = self.sell(self.potato, 1, 7000)
        self.client.post(f'/api/orders/{cancelled.pk}/cancel/')
        Order.objects.create(buyer=self.buyer, seller=self.seller, total_price=9999, status='delivered')

        data = self.get(self.seller, MINE_URL).data

        one = {'count': 1, 'items_total': 4000, 'shipping_total': 3000, 'commission': 400, 'amount': 6600}
        self.assertEqual(data['stages'], {'progress': one, 'confirming': one, 'held': one, 'ready': one})
        self.assertEqual((data['commission_percent'], data['paid'], data['account']), (10, [], None))

    def test_commission_stays_as_it_was_when_sold(self):
        self.sell(self.potato, 1, 7000, delivered=4)
        with patch('apps.settlements.rules.COMMISSION_PERCENT', 50):
            self.assertEqual(self.get(self.seller, MINE_URL).data['stages']['ready']['commission'], 400)

    def test_account_number_is_hidden_and_encrypted(self):
        response = self.save_account(self.seller)
        self.assertEqual((response.status_code, response.data['number']), (200, '••••7891'))
        self.assertEqual(self.get(self.seller, MINE_URL).data['account']['number'], '••••7891')
        self.assertNotIn('5678', PayoutAccount.objects.get().encrypted_number)
        self.assertIsNone(self.get(self.seller2, MINE_URL).data['account'])
        self.sell(self.potato, 1, 7000, delivered=4)
        self.assertEqual(self.get(self.admin, DUE_URL).data['sellers'][0]['account']['number'], '30212345678 91'.replace(' ', ''))
        # 서버 키를 바꿔 풀 수 없게 되면 다시 입력받음
        with override_settings(SECRET_KEY='x' * 50):
            self.client.force_authenticate(self.seller)
            self.assertIsNone(self.client.get(MINE_URL).data['account'])

    def test_bad_accounts_are_rejected(self):
        for field, value in (('bank', ''), ('holder', ' '), ('number', '12-34'), ('number', '1234567890123456789'), ('number', '계좌')):
            response = self.save_account(self.seller, **{field: value})
            self.assertEqual((response.status_code, list(response.data)), (400, [field]))

    def test_admin_sees_what_to_send(self):
        self.save_account(self.seller)
        ready = self.sell(self.potato, 2, 11000, delivered=4)
        confirming = self.sell(self.potato, 1, 7000, delivered=6)
        self.sell(self.grape, 1, 12000)

        sellers = self.get(self.admin, DUE_URL).data['sellers']

        self.assertEqual([(s['username'], s['ready']['amount']) for s in sellers], [('seller', 10200)])
        self.assertEqual([(o['id'], o['state'], o['amount'], str(o['payable_on'])) for o in sellers[0]['orders']],
                         [(ready.pk, 'ready', 10200, '2027-01-07'), (confirming.pk, 'confirming', 6600, '2027-01-11')])

    def test_paying_out_settles_only_ready_orders_once(self):
        self.save_account(self.seller)
        first, second = self.sell(self.potato, 1, 7000, delivered=4), self.sell(self.potato, 1, 7000, delivered=3)
        waiting = self.sell(self.potato, 1, 7000, delivered=6)
        other = self.sell(self.grape, 1, 12000, delivered=4)

        response = self.pay_out(13200)

        self.assertEqual(response.status_code, 201, response.data)
        settled = Settlement.objects.get()
        self.assertEqual((settled.amount, settled.commission, settled.order_count, settled.created_by), (13200, 800, 2, self.admin))
        self.assertEqual(set(settled.orders.all()), {first, second})
        self.assertFalse(Order.objects.filter(pk__in=[waiting.pk, other.pk], settlement__isnull=False).exists())
        self.assertEqual(self.pay_out(13200).status_code, 400)
        data = self.get(self.seller, MINE_URL).data
        self.assertEqual((data['stages']['ready']['count'], data['stages']['confirming']['count']), (0, 1))
        self.assertEqual([(p['amount'], p['bank'], p['number']) for p in data['paid']], [(13200, '농협은행', '••••7891')])
        self.assertEqual(self.get(self.seller2, MINE_URL).data['paid'], [])
        self.assertEqual(self.get(self.admin, DUE_URL).data['paid'][0]['username'], 'seller')

    def test_nothing_is_recorded_if_the_amount_changed_or_there_is_no_account(self):
        self.sell(self.potato, 1, 7000, delivered=4)
        self.assertEqual(self.pay_out(6600).status_code, 400)
        self.save_account(self.seller)
        # 관리자가 화면을 연 뒤에 정산할 주문이 늘어난 경우
        self.sell(self.potato, 1, 7000, delivered=4)
        self.assertEqual(self.pay_out(6600).status_code, 400)
        self.assertFalse(Settlement.objects.exists())
        self.assertEqual(self.pay_out(13200).status_code, 201)

    def test_held_orders_wait_until_released(self):
        self.save_account(self.seller)
        order = self.sell(self.potato, 1, 7000, delivered=6)
        self.assertEqual(self.hold(order, True).status_code, 200)
        with patch('apps.settlements.rules.today', return_value=date(2027, 2, 1)):
            self.assertEqual(self.pay_out(6600).status_code, 400)
            self.assertEqual(self.get(self.admin, DUE_URL).data['sellers'][0]['orders'][0]['state'], 'held')
            self.hold(order, False)
            self.assertEqual(self.pay_out(6600).status_code, 201)
        self.assertEqual(self.hold(order, True).status_code, 400)
        self.assertEqual(self.hold(self.sell(self.potato, 1, 7000), True).status_code, 400)
