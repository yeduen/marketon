from unittest.mock import patch

from django.contrib.auth import get_user_model
from rest_framework.test import APITestCase

from apps.carts.models import CartItem
from apps.products.models import Product

from .models import Order

ORDERS_URL = '/api/orders/'
RECEIVED_URL = '/api/orders/received/'
SUMMARY_URL = '/api/orders/summary/'
PARCEL = {'courier': 'cj', 'tracking_number': '1234-5678 9012'}


class OrderTests(APITestCase):
    def setUp(self):
        users = get_user_model().objects
        self.seller = users.create_user('seller', 'seller@example.com', is_seller=True)
        self.seller2 = users.create_user('seller2', 'seller2@example.com', is_seller=True)
        self.buyer = users.create_user('buyer', 'buyer@example.com')
        self.other = users.create_user('other', 'other@example.com')
        self.admin = users.create_user('boss', 'boss@example.com', is_staff=True)
        self.potato = self.make_product('감자', 4000, 5, self.seller)
        self.grape = self.make_product('포도', 12000, 3, self.seller2)
        self.client.force_authenticate(self.buyer)

    def make_product(self, name, price, stock, seller):
        return Product.objects.create(
            name=name, description='-', price=price, category='채소', stock=stock, created_by=seller)

    def set_shipping(self, seller, fee, free_over):
        get_user_model().objects.filter(pk=seller.pk).update(shipping_fee=fee, free_shipping_over=free_over)

    def put(self, product, quantity):
        CartItem.objects.create(user=self.buyer, product=product, quantity=quantity)

    def order(self, total, **changes):
        return self.client.post(ORDERS_URL, {
            'recipient': '김구매', 'phone': '010-1234-5678', 'postal_code': '58217',
            'address': '전남 나주시 시청길 22', 'address_detail': '101호', 'memo': '문 앞에',
            'expected_total': total, **changes}, format='json')

    def make_order(self, quantity=2):
        self.client.force_authenticate(self.buyer)
        self.put(self.potato, quantity)
        return self.order(4000 * quantity).data[0]

    def stock(self, product):
        return Product.objects.get(pk=product.pk).stock

    def act(self, user, order, name, **data):
        self.client.force_authenticate(user)
        return self.client.post(f"{ORDERS_URL}{order['id']}/{name}/", data, format='json')

    def test_login_is_required(self):
        self.client.force_authenticate(None)
        for url in (ORDERS_URL, RECEIVED_URL, SUMMARY_URL, f'{ORDERS_URL}1/'):
            self.assertEqual(self.client.get(url).status_code, 401)
        self.assertEqual(self.order(0).status_code, 401)

    def test_makes_one_order_per_seller_and_empties_the_cart(self):
        self.put(self.potato, 2)
        self.put(self.grape, 1)

        response = self.order(20000)

        self.assertEqual(response.status_code, 201, response.data)
        self.assertEqual(
            [(o['seller'], o['total_price'], o['items'][0]['name'], o['items'][0]['quantity']) for o in response.data],
            [('seller', '8000.00', '감자', 2), ('seller2', '12000.00', '포도', 1)])
        self.assertEqual(response.data[0]['phone'], '01012345678')
        self.assertEqual(response.data[0]['status_label'], '주문 접수')
        self.assertEqual((self.stock(self.potato), self.stock(self.grape)), (3, 2))
        self.assertFalse(CartItem.objects.exists())
        self.assertEqual(self.client.get(ORDERS_URL).data['count'], 2)

    def assert_nothing_happened(self, response):
        self.assertEqual(response.status_code, 400, response.data)
        self.assertFalse(Order.objects.exists())
        self.assertEqual((self.stock(self.potato), CartItem.objects.count()), (5, 2))

    def test_rejects_the_whole_order_if_one_item_is_short(self):
        self.put(self.potato, 2)
        self.put(self.grape, 3)
        # 확인한 직후 다른 사람이 사 간 경우: 앞에서 줄인 감자 재고도 되돌려야 함
        with patch.object(CartItem, 'problem', ''):
            Product.objects.filter(pk=self.grape.pk).update(stock=2)
            response = self.order(44000)
        self.assert_nothing_happened(response)
        self.assertIn('포도', str(response.data['detail']))
        self.assert_nothing_happened(self.order(44000))

    def test_rejects_when_the_price_changed(self):
        self.put(self.potato, 1)
        self.put(self.grape, 1)
        Product.objects.filter(pk=self.grape.pk).update(price=15000)
        self.assert_nothing_happened(self.order(16000))

    def test_each_order_includes_its_sellers_shipping_fee(self):
        self.set_shipping(self.seller, 3000, 30000)
        self.set_shipping(self.seller2, 2500, 12000)
        self.put(self.potato, 2)
        self.put(self.grape, 1)
        # 배송비를 뺀 금액으로는 주문되지 않음
        self.assert_nothing_happened(self.order(20000))

        orders = self.order(23000).data

        self.assertEqual([(o['shipping_fee'], o['total_price']) for o in orders], [(3000, '11000.00'), (0, '12000.00')])
        # 나중에 배송비를 바꿔도 이미 받은 주문은 그대로
        self.set_shipping(self.seller, 9000, None)
        order = self.client.get(f"{ORDERS_URL}{orders[0]['id']}/").data
        self.assertEqual((order['shipping_fee'], order['total_price']), (3000, '11000.00'))

    def test_rejects_when_the_shipping_fee_changed(self):
        self.put(self.potato, 1)
        self.put(self.grape, 1)
        self.set_shipping(self.seller, 3000, None)
        self.assert_nothing_happened(self.order(16000))

    def test_empty_cart_and_bad_shipping_are_rejected(self):
        self.assertEqual(self.order(0).status_code, 400)
        self.put(self.potato, 1)
        for field, value in (('recipient', ' '), ('phone', '123'), ('postal_code', '1'), ('address', '')):
            response = self.order(4000, **{field: value})
            self.assertEqual((response.status_code, list(response.data)), (400, [field]))

    def test_keeps_what_was_bought_after_the_product_changes(self):
        order = self.make_order()
        Product.objects.filter(pk=self.potato.pk).update(name='고구마', price=1)
        self.assertEqual(self.client.get(f"{ORDERS_URL}{order['id']}/").data['items'][0]['name'], '감자')
        self.potato.delete()
        item = self.client.get(f"{ORDERS_URL}{order['id']}/").data['items'][0]
        self.assertEqual((item['product'], item['name'], item['price']), (None, '감자', '4000.00'))

    def test_who_can_see_an_order(self):
        order = self.make_order()
        for user, code, received in (
                (self.buyer, 200, 0), (self.seller, 200, 1), (self.admin, 200, 1),
                (self.seller2, 404, 0), (self.other, 404, 0)):
            with self.subTest(user=user.username):
                self.client.force_authenticate(user)
                self.assertEqual(self.client.get(f"{ORDERS_URL}{order['id']}/").status_code, code)
                self.assertEqual(self.client.get(RECEIVED_URL).data['count'], received)
                self.assertEqual(self.client.get(ORDERS_URL).data['count'], int(user == self.buyer))

    def test_seller_moves_the_order_one_step_at_a_time(self):
        order = self.make_order()
        self.assertIsNone(order['next_status'])
        self.assertEqual(self.act(self.buyer, order, 'status', status='preparing').status_code, 403)
        self.assertEqual(self.act(self.seller2, order, 'status', status='preparing').status_code, 404)
        self.assertEqual(self.act(self.seller, order, 'status', status='shipped').status_code, 400)

        for status in ('preparing', 'shipped', 'delivered'):
            response = self.act(self.seller, order, 'status', status=status, **PARCEL)
            self.assertEqual((response.status_code, response.data['status']), (200, status))
        self.assertIsNone(response.data['next_status'])
        self.assertEqual(self.act(self.seller, order, 'status', status='cancelled').status_code, 400)

    def test_shipping_needs_a_courier_and_tracking_number(self):
        order = self.make_order()
        self.act(self.seller, order, 'status', status='preparing', **PARCEL)
        for data, field in (
                ({}, 'courier'), ({'courier': 'x', 'tracking_number': '123456789012'}, 'courier'),
                ({'courier': 'cj'}, 'tracking_number'), ({'courier': 'cj', 'tracking_number': '12ab'}, 'tracking_number')):
            with self.subTest(data=data):
                response = self.act(self.seller, order, 'status', status='shipped', **data)
                self.assertEqual(response.status_code, 400)
                self.assertIn(field, response.data)
        saved = Order.objects.get(pk=order['id'])
        self.assertEqual((saved.status, saved.courier), ('preparing', ''))

        self.act(self.seller, order, 'status', status='shipped', **PARCEL)

        self.client.force_authenticate(self.buyer)
        seen = self.client.get(f"{ORDERS_URL}{order['id']}/").data
        self.assertEqual((seen['status'], seen['courier_label'], seen['tracking_number']),
                         ('shipped', 'CJ대한통운', '123456789012'))

    def test_seller_can_deliver_in_person_and_fix_the_tracking_number(self):
        order = self.make_order()
        self.assertEqual(self.act(self.seller, order, 'tracking', **PARCEL).status_code, 400)
        self.act(self.seller, order, 'status', status='preparing')
        self.assertEqual(self.act(self.seller, order, 'status', status='shipped', courier='direct').status_code, 200)

        self.assertEqual(self.act(self.buyer, order, 'tracking', **PARCEL).status_code, 403)
        self.assertEqual(self.act(self.seller2, order, 'tracking', **PARCEL).status_code, 404)
        self.assertEqual(self.act(self.seller, order, 'tracking', **PARCEL).data['tracking_number'], '123456789012')
        # 직접 배송으로 바꾸면 남은 송장번호는 지움
        self.assertEqual(
            self.act(self.seller, order, 'tracking', **{**PARCEL, 'courier': 'direct'}).data['tracking_number'], '')

        self.act(self.seller, order, 'status', status='delivered')
        self.assertEqual(self.act(self.seller, order, 'tracking', **PARCEL).status_code, 400)

    def test_received_orders_by_status_and_summary(self):
        order = self.make_order(1)
        self.make_order(1)
        self.act(self.seller, order, 'status', status='preparing')
        Product.objects.filter(pk=self.grape.pk).update(stock=0)

        self.assertEqual([o['id'] for o in self.client.get(RECEIVED_URL, {'status': 'preparing'}).data['results']],
                         [order['id']])
        for user, received, preparing, sold_out in (
                (self.seller, 1, 1, 0), (self.seller2, 0, 0, 1), (self.admin, 1, 1, 1), (self.buyer, 0, 0, 0)):
            with self.subTest(user=user.username):
                self.client.force_authenticate(user)
                self.assertEqual(self.client.get(SUMMARY_URL).data, {
                    'received': received, 'preparing': preparing, 'shipped': 0, 'delivered': 0, 'cancelled': 0,
                    'sold_out': sold_out})

    def test_cancelling_puts_the_stock_back_once(self):
        order = self.make_order()
        self.assertTrue(order['can_cancel'])

        response = self.act(self.buyer, order, 'cancel')

        self.assertEqual((response.status_code, response.data['status']), (200, 'cancelled'))
        self.assertEqual(self.stock(self.potato), 5)
        self.assertEqual(self.act(self.buyer, order, 'cancel').status_code, 400)
        self.assertEqual(self.stock(self.potato), 5)

    def test_who_can_cancel_and_until_when(self):
        order = self.make_order()
        self.assertEqual(self.act(self.other, order, 'cancel').status_code, 404)
        self.act(self.seller, order, 'status', status='preparing')
        self.assertEqual(self.act(self.buyer, order, 'cancel').status_code, 400)
        self.assertEqual(self.act(self.seller, order, 'cancel').status_code, 200)

        order = self.make_order()
        for status in ('preparing', 'shipped'):
            self.act(self.seller, order, 'status', status=status, **PARCEL)
        self.assertEqual(self.act(self.admin, order, 'cancel').status_code, 400)

    def test_does_not_overwrite_a_change_made_meanwhile(self):
        order = self.make_order()
        stale = Order.objects.get(pk=order['id'])
        Order.objects.filter(pk=stale.pk).update(status='preparing')
        with patch('apps.orders.views.OrderViewSet.get_object', return_value=stale):
            self.assertEqual(self.act(self.buyer, order, 'cancel').status_code, 400)
        self.assertEqual(self.stock(self.potato), 3)


class ProfileAddressTests(APITestCase):
    def test_profile_has_my_shipping_address(self):
        user = get_user_model().objects.create_user(
            'buyer', 'buyer@example.com', phone_number='01012345678', postal_code='58217', address='나주시')
        self.client.force_authenticate(user)
        profile = self.client.get('/api/auth/profile/').data
        self.assertEqual((profile['phone_number'], profile['postal_code'], profile['address']),
                         ('01012345678', '58217', '나주시'))
