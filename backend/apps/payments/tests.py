import re
from datetime import timedelta
from unittest.mock import Mock, patch

import requests
from django.contrib.auth import get_user_model
from django.db import connection
from django.test import override_settings
from django.test.utils import CaptureQueriesContext
from django.utils import timezone
from rest_framework.test import APITestCase

from apps.carts.models import CartItem
from apps.orders.models import Order
from apps.products.models import Product
from apps.users.consent import LEGAL_VERSION

from .models import Payment

PAYMENTS_URL = '/api/payments/'
CONFIRM_URL = '/api/payments/confirm/'
ORDERS_URL = '/api/orders/'
SHIPPING = {
    'recipient': '김구매', 'phone': '010-1234-5678', 'postal_code': '58217',
    'address': '전남 나주시 시청길 22', 'address_detail': '101호', 'memo': '문 앞에'}


AGREED = {'agree_sharing': True, 'legal_version': LEGAL_VERSION}


class FakeToss:
    """토스페이먼츠 서버 흉내. 결제를 기억하고, 같은 멱등키에는 처음 답을 그대로 돌려줌"""
    def __init__(self):
        self.payments = {}
        self.answers = {}
        self.calls = []
        # 다음 요청들에서 일어날 일: 'timeout'(처리 안 됨), 'lost'(처리됐지만 답이 안 옴), (상태코드, 오류코드)
        self.troubles = []

    def request(self, method, url, json=None, headers=None, auth=None, timeout=None):
        assert timeout and auth == ('test_sk_secret', '')
        path = url.removeprefix('https://api.tosspayments.com/v1/payments/')
        assert path != url
        key = (headers or {}).get('Idempotency-Key')
        self.calls.append((method, path, json, key))
        trouble = self.troubles.pop(0) if self.troubles else None
        if trouble == 'timeout':
            raise requests.Timeout()
        if key and key in self.answers:
            answer = self.answers[key]
        elif isinstance(trouble, tuple):
            answer = (trouble[0], {'code': trouble[1], 'message': '한도초과 혹은 잔액부족으로 결제에 실패했습니다.'})
        else:
            answer = self.handle(method, path, json)
        if key and answer[0] < 500 and answer[0] != 409:
            self.answers[key] = answer
        if trouble == 'lost':
            raise requests.ConnectionError()
        return Mock(status_code=answer[0], json=lambda: answer[1])

    def handle(self, method, path, json):
        if path == 'confirm':
            known = self.payments.get(json['paymentKey'])
            if known:
                return 400, {'code': 'ALREADY_PROCESSED_PAYMENT', 'message': '이미 처리된 결제 입니다.'}
            self.payments[json['paymentKey']] = {
                'status': 'DONE', 'paymentKey': json['paymentKey'], 'orderId': json['orderId'], 'method': '카드',
                'totalAmount': json['amount'], 'balanceAmount': json['amount'],
                'receipt': {'url': 'https://dashboard.tosspayments.com/receipt/1'}}
            return 200, dict(self.payments[json['paymentKey']])
        payment = self.payments.get(path.split('/')[0])
        if payment is None:
            return 404, {'code': 'NOT_FOUND_PAYMENT', 'message': '존재하지 않는 결제 정보 입니다.'}
        if path.endswith('/cancel'):
            if not payment['balanceAmount']:
                return 400, {'code': 'ALREADY_CANCELED_PAYMENT', 'message': '이미 취소된 결제 입니다.'}
            payment['balanceAmount'] -= json.get('cancelAmount', payment['balanceAmount'])
            payment['status'] = 'PARTIAL_CANCELED' if payment['balanceAmount'] else 'CANCELED'
        return 200, dict(payment)


@override_settings(TOSS_CLIENT_KEY='test_ck_client', TOSS_SECRET_KEY='test_sk_secret')
class PaymentTestCase(APITestCase):
    """결제까지 마친 주문이 필요한 테스트의 공통 준비"""
    def setUp(self):
        users = get_user_model().objects
        self.seller = users.create_user('seller', 'seller@example.com', is_seller=True, shop_name='해뜰 농장')
        self.seller2 = users.create_user('seller2', 'seller2@example.com', is_seller=True, shop_name='푸른 농장')
        self.buyer = users.create_user('buyer', 'buyer@example.com')
        self.other = users.create_user('other', 'other@example.com')
        self.admin = users.create_user('boss', 'boss@example.com', is_staff=True)
        self.potato = self.make_product('감자', 4000, 5, self.seller)
        self.grape = self.make_product('포도', 12000, 3, self.seller2)
        self.client.force_authenticate(self.buyer)
        self.toss = FakeToss()
        patcher = patch('apps.payments.toss.requests.request', self.toss.request)
        patcher.start()
        self.addCleanup(patcher.stop)

    def make_product(self, name, price, stock, seller):
        return Product.objects.create(
            name=name, description='-', price=price, category='채소', stock=stock, created_by=seller)

    def put(self, product, quantity):
        CartItem.objects.create(user=self.buyer, product=product, quantity=quantity)

    def stock(self, product):
        return Product.objects.get(pk=product.pk).stock

    def prepare(self, total, **changes):
        return self.client.post(PAYMENTS_URL, {**SHIPPING, **AGREED, 'expected_total': total, **changes}, format='json')

    def confirm(self, prepared, **changes):
        """결제창에서 카드 인증을 마치고 돌아온 뒤의 요청"""
        return self.client.post(CONFIRM_URL, {
            'payment_key': 'key-' + prepared['order_id'], 'order_id': prepared['order_id'],
            'amount': prepared['amount'], **changes}, format='json')

    def order(self, total, **changes):
        response = self.prepare(total, **changes)
        return self.confirm(response.data) if response.status_code == 201 else response


class PaymentTests(PaymentTestCase):
    def test_must_agree_to_give_the_seller_the_address_every_time(self):
        self.put(self.potato, 1)

        for changes, field in (({'agree_sharing': False}, 'agree_sharing'), ({'legal_version': 'old'}, 'legal_version')):
            response = self.prepare(4000, **changes)
            self.assertEqual((response.status_code, list(response.data)), (400, [field]))
        self.assertFalse(self.buyer.consents.exists())

        for _ in range(2):
            self.assertEqual(self.prepare(4000).status_code, 201)
        self.assertEqual(
            list(self.buyer.consents.values_list('kind', 'version', 'agreed')), [('sharing', LEGAL_VERSION, True)] * 2)
        self.assertEqual(Payment.objects.first().shipping.keys(), SHIPPING.keys())

    def assert_not_ordered(self, potatoes=2):
        self.assertFalse(Order.objects.exists())
        self.assertEqual(self.stock(self.potato), 5)
        self.assertEqual([(c.product.name, c.quantity) for c in CartItem.objects.all()], [('감자', potatoes)])

    def confirms(self):
        return [call for call in self.toss.calls if call[1] == 'confirm']

    def test_preparing_changes_nothing_yet(self):
        self.put(self.potato, 2)
        self.put(self.grape, 1)

        response = self.prepare(20000)

        self.assertEqual(response.status_code, 201, response.data)
        self.assertEqual(
            {k: response.data[k] for k in ('amount', 'order_name', 'client_key')},
            {'amount': 20000, 'order_name': '감자 외 1건', 'client_key': 'test_ck_client'})
        self.assertRegex(response.data['order_id'], r'^[A-Za-z0-9_-]{10,64}$')
        self.assertRegex(response.data['customer_key'], r'^[A-Za-z0-9_-]{22,255}$')
        self.assertNotIn('test_sk_secret', str(response.data))
        self.assertEqual((Order.objects.count(), self.stock(self.potato), CartItem.objects.count()), (0, 5, 2))
        self.assertEqual(self.toss.calls, [])

    def test_unusable_without_keys_or_login(self):
        self.put(self.potato, 1)
        with override_settings(TOSS_SECRET_KEY=''):
            self.assertEqual(self.prepare(4000).status_code, 503)
        self.client.force_authenticate(None)
        self.assertEqual(self.prepare(4000).status_code, 401)
        self.assertEqual(self.client.post(CONFIRM_URL, {}).status_code, 401)

    def test_orders_cannot_be_made_without_paying(self):
        self.put(self.potato, 1)
        response = self.client.post(ORDERS_URL, {**SHIPPING, 'expected_total': 4000}, format='json')
        self.assertEqual(response.status_code, 405)

    def test_amounts_that_cannot_be_paid(self):
        for price in (0, 99, '1000.50'):
            with self.subTest(price=price):
                CartItem.objects.all().delete()
                self.put(self.make_product('덤', price, 5, self.seller), 1)
                self.assertEqual(self.prepare(price).status_code, 400)

    def test_paying_makes_the_orders(self):
        self.put(self.potato, 2)
        self.put(self.grape, 1)
        prepared = self.prepare(20000).data

        response = self.confirm(prepared)

        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual([(o['seller'], o['total_price'], o['payment_method']) for o in response.data],
                         [('해뜰 농장', '8000.00', '카드'), ('푸른 농장', '12000.00', '카드')])
        self.assertEqual(response.data[0]['receipt_url'], 'https://dashboard.tosspayments.com/receipt/1')
        method, path, body, key = self.toss.calls[0]
        self.assertEqual((method, path, body), ('POST', 'confirm', {
            'paymentKey': 'key-' + prepared['order_id'], 'orderId': prepared['order_id'], 'amount': 20000}))
        self.assertTrue(key)
        # 주소는 주문에 옮겨 적었으므로 결제 기록에는 남기지 않음
        self.assertEqual(Payment.objects.get().shipping, {})
        # 영수증에는 다른 판매자의 상품도 있으므로 산 사람에게만 보임
        self.client.force_authenticate(self.seller)
        self.assertEqual(self.client.get('/api/orders/received/').data['results'][0]['receipt_url'], '')

    def test_confirming_twice_orders_once(self):
        self.put(self.potato, 2)
        prepared = self.prepare(8000).data
        first, second = self.confirm(prepared), self.confirm(prepared)
        self.assertEqual((second.status_code, second.data), (200, first.data))
        self.assertEqual((Order.objects.count(), self.stock(self.potato), len(self.confirms())), (1, 3, 1))

    def test_changed_amount_or_someone_elses_payment_is_refused(self):
        self.put(self.potato, 2)
        prepared = self.prepare(8000).data
        self.assertEqual(self.confirm(prepared, amount=100).status_code, 400)
        self.assertEqual(self.confirm(prepared, payment_key='../cancel').status_code, 400)
        self.client.force_authenticate(self.other)
        self.assertEqual(self.confirm(prepared).status_code, 404)
        self.assertEqual(self.toss.calls, [])
        self.assert_not_ordered()

    def test_nothing_is_charged_if_the_cart_or_stock_changed(self):
        self.put(self.potato, 2)
        prepared = self.prepare(8000).data
        Product.objects.filter(pk=self.potato.pk).update(price=5000)
        self.assertEqual(self.confirm(prepared).status_code, 400)
        Product.objects.filter(pk=self.potato.pk).update(price=4000, stock=1)
        self.assertEqual(self.confirm(prepared).status_code, 400)
        self.assertEqual((self.toss.calls, Order.objects.count(), CartItem.objects.count()), ([], 0, 1))
        # 재고가 다시 생기면 같은 결제를 이어갈 수 있음
        Product.objects.filter(pk=self.potato.pk).update(stock=2)
        self.assertEqual(self.confirm(prepared).status_code, 200)

    def test_a_refused_card_puts_everything_back(self):
        self.put(self.potato, 2)
        self.toss.troubles = [(403, 'REJECT_CARD_PAYMENT')]
        prepared = self.prepare(8000).data

        response = self.confirm(prepared)

        self.assertEqual(response.status_code, 400)
        self.assertIn('한도초과', str(response.data['detail']))
        self.assert_not_ordered()
        self.assertEqual(self.confirm(prepared).status_code, 400)
        self.assertEqual(self.order(8000).status_code, 200)

    def test_stock_always_changes_in_the_same_order(self):
        # 같은 상품들을 서로 다른 순서로 담은 두 사람이 동시에 주문하면, PostgreSQL에서는 서로 기다리다 한쪽이 실패함
        self.put(self.grape, 1)
        self.put(self.potato, 1)
        self.toss.troubles = [(400, 'REJECT_CARD_PAYMENT')]
        with CaptureQueriesContext(connection) as queries:
            self.assertEqual(self.order(16000).status_code, 400)
        changed = [int(re.search(r'"id" = (\d+)', query['sql'])[1]) for query in queries
                   if query['sql'].startswith('UPDATE "products_product"')]
        first, second = sorted([self.potato.pk, self.grape.pk])
        self.assertEqual(changed, [first, second] * 2)

    def test_a_refusal_keeps_what_was_put_in_the_cart_meanwhile(self):
        self.put(self.potato, 2)

        def refuse(*args, **kwargs):
            self.put(self.potato, 1)
            return Mock(status_code=403, json=lambda: {'code': 'REJECT_CARD_PAYMENT', 'message': '거절'})
        prepared = self.prepare(8000).data
        missing = Mock(status_code=404, json=lambda: {'code': 'NOT_FOUND_PAYMENT'})
        with patch('apps.payments.toss.requests.request', Mock(side_effect=lambda method, *a, **k:
                   refuse() if method == 'POST' else missing)):
            self.assertEqual(self.confirm(prepared).status_code, 400)
        self.assert_not_ordered(potatoes=1)

    def test_wrong_keys_do_not_hold_the_stock(self):
        self.put(self.potato, 2)
        self.toss.troubles = [(401, 'UNAUTHORIZED_KEY')]
        self.assertEqual(self.order(8000).status_code, 400)
        self.assert_not_ordered()

    def test_lost_answers_are_checked_again_instead_of_guessed(self):
        for trouble in ('timeout', 'lost', (500, 'FAILED_INTERNAL'), (409, 'IDEMPOTENT_REQUEST_PROCESSING')):
            with self.subTest(trouble=trouble):
                Order.objects.all().delete()
                Product.objects.filter(pk=self.potato.pk).update(stock=5)
                self.put(self.potato, 2)
                self.toss.troubles = [trouble]
                prepared = self.prepare(8000).data

                self.assertEqual(self.confirm(prepared).status_code, 503)
                # 결과를 모르는 동안 재고는 잡아 두고, 판매자에게는 보이지 않음
                self.assertEqual((self.stock(self.potato), Order.objects.placed().count()), (3, 0))
                self.assertEqual(self.confirm(prepared).status_code, 200)
                self.assertEqual((self.stock(self.potato), Order.objects.placed().count()), (3, 1))

    def test_someone_opening_the_order_list_settles_a_lost_answer(self):
        for user, url in ((self.buyer, ORDERS_URL), (self.seller, '/api/orders/received/'), (self.seller, '/api/orders/summary/')):
            with self.subTest(url=url):
                Order.objects.all().delete()
                self.client.force_authenticate(self.buyer)
                self.put(self.potato, 1)
                self.toss.troubles = ['lost']
                self.assertEqual(self.order(4000).status_code, 503)
                self.client.force_authenticate(user)
                data = self.client.get(url).data
                self.assertEqual(data.get('count', data.get('received')), 1)

    def test_the_list_still_opens_while_toss_is_down(self):
        self.put(self.potato, 1)
        self.toss.troubles = ['lost', 'timeout', 'timeout']
        self.order(4000)
        response = self.client.get(ORDERS_URL)
        self.assertEqual((response.status_code, response.data['count']), (200, 0))
        self.assertEqual(Payment.objects.get().status, 'confirming')

    def test_another_payments_key_does_not_pay_for_this_one(self):
        self.put(self.potato, 1)
        paid = self.prepare(4000).data
        self.confirm(paid)
        self.put(self.potato, 1)
        response = self.confirm(self.prepare(4000).data, payment_key='key-' + paid['order_id'])
        self.assertEqual(response.status_code, 400)
        self.assertEqual((Order.objects.count(), self.stock(self.potato)), (1, 4))

    def test_abandoned_payments_are_cleaned_up(self):
        self.put(self.potato, 1)
        self.prepare(4000)
        Payment.objects.update(created_at=timezone.now() - timedelta(hours=2))
        self.prepare(4000)
        self.prepare(4000)
        self.assertEqual(Payment.objects.count(), 2)


class RefundTests(PaymentTestCase):
    def pay(self):
        self.put(self.potato, 2)
        self.put(self.grape, 1)
        return self.order(20000).data

    def cancel(self, order):
        return self.client.post(f"{ORDERS_URL}{order['id']}/cancel/")

    def refunds(self):
        return [call for call in self.toss.calls if call[1].endswith('/cancel')]

    def balance(self):
        return next(iter(self.toss.payments.values()))['balanceAmount']

    def test_cancelling_refunds_only_that_order(self):
        potato, grape = self.pay()
        self.assertEqual(potato['refund_status'], None)

        response = self.cancel(potato)

        self.assertEqual((response.status_code, response.data['refund_status']), (200, 'done'))
        self.assertEqual((self.balance(), self.refunds()[0][2]['cancelAmount']), (12000, 8000))
        self.assertEqual(self.cancel(potato).status_code, 400)
        self.assertEqual(self.balance(), 12000)
        self.cancel(grape)
        self.assertEqual(self.balance(), 0)

    def test_an_unanswered_refund_is_retried_without_paying_twice(self):
        for trouble in ('timeout', 'lost'):
            with self.subTest(trouble=trouble):
                self.toss.payments.clear()
                potato, _ = self.pay()
                self.toss.troubles = [trouble]
                response = self.cancel(potato)
                self.assertEqual((response.data['status'], response.data['refund_status']), ('cancelled', 'pending'))

                seen = {o['id']: o for o in self.client.get(ORDERS_URL).data['results']}
                self.assertEqual(seen[potato['id']]['refund_status'], 'done')
                self.assertEqual(self.balance(), 12000)
                self.client.get(ORDERS_URL)
                self.assertEqual(self.balance(), 12000)
                Product.objects.update(stock=5)

    def test_a_refused_refund_is_tried_afresh_later(self):
        potato, _ = self.pay()
        self.toss.troubles = [(403, 'NOT_CANCELABLE_AMOUNT')]
        self.assertEqual(self.cancel(potato).data['refund_status'], 'pending')
        self.client.get(ORDERS_URL)
        self.assertEqual(Order.objects.get(pk=potato['id']).refund_status, 'done')
        self.assertEqual(self.balance(), 12000)

    def test_already_refunded_by_hand_counts_as_done(self):
        potato, _ = self.pay()
        next(iter(self.toss.payments.values())).update(balanceAmount=0, status='CANCELED')
        self.assertEqual(self.cancel(potato).data['refund_status'], 'done')

    def test_orders_from_before_payments_have_no_refund(self):
        order = Order.objects.create(buyer=self.buyer, seller=self.seller, total_price=4000)
        response = self.cancel({'id': order.pk})
        self.assertEqual((response.status_code, response.data['refund_status'], response.data['payment_method']),
                         (200, None, ''))
        self.assertEqual(self.toss.calls, [])
