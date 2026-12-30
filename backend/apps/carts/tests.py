from django.contrib.auth import get_user_model
from rest_framework.test import APITestCase

from apps.products.models import Product

CART_URL = '/api/carts/'
ITEMS_URL = '/api/carts/items/'


class CartTests(APITestCase):
    def setUp(self):
        users = get_user_model().objects
        self.seller = users.create_user('seller', 'seller@example.com', shop_name='해뜰 농장')
        self.buyer = users.create_user('buyer', 'buyer@example.com')
        self.other = users.create_user('other', 'other@example.com', shop_name='푸른 농장')
        self.potato = self.make_product('감자', 4000, 5)
        self.client.force_authenticate(self.buyer)

    def make_product(self, name, price, stock, **fields):
        return Product.objects.create(
            name=name, description='-', price=price, category='채소', stock=stock, created_by=self.seller, **fields)

    def add(self, product=None, quantity=1):
        return self.client.post(
            ITEMS_URL, {'product_id': (product or self.potato).id, 'quantity': quantity}, format='json')

    def test_login_is_required(self):
        self.client.force_authenticate(None)
        self.assertEqual(self.client.get(CART_URL).status_code, 401)
        self.assertEqual(self.add().status_code, 401)

    def test_adds_up_items(self):
        self.add(quantity=2)
        self.add(self.make_product('포도', 12000, 3))
        self.assertEqual(self.add().status_code, 200)

        cart = self.client.get(CART_URL).data

        self.assertEqual([(i['product']['name'], i['quantity']) for i in cart['items']], [('감자', 3), ('포도', 1)])
        self.assertEqual(cart['total_price'], '24000.00')

    def test_cannot_hold_more_than_the_stock(self):
        self.assertEqual(self.add(quantity=6).status_code, 400)
        self.assertEqual(self.client.get(CART_URL).data['items'], [])

        self.add(quantity=4)
        response = self.add(quantity=2)
        self.assertEqual(response.status_code, 400)
        self.assertIn('이미 4개', str(response.data['detail']))
        self.assertEqual(self.client.get(CART_URL).data['items'][0]['quantity'], 4)

    def test_hidden_sold_out_and_bad_quantities_are_rejected(self):
        self.assertEqual(self.add(self.make_product('숨김', 1, 5, is_active=False)).status_code, 404)
        self.assertEqual(self.add(self.make_product('품절', 1, 0)).status_code, 400)
        for quantity in (0, -1, 'x', 1000):
            self.assertEqual(self.add(quantity=quantity).status_code, 400)

    def test_change_and_remove(self):
        item_url = f"{ITEMS_URL}{self.add().data['items'][0]['id']}/"

        self.assertEqual(self.client.patch(item_url, {'quantity': 5}, format='json').data['total_price'], '20000.00')
        for quantity in (6, 0):
            self.assertEqual(self.client.patch(item_url, {'quantity': quantity}, format='json').status_code, 400)
        self.assertEqual(self.client.delete(item_url).data,
                         {'items': [], 'sellers': [], 'shipping_fee': 0, 'total_price': '0.00'})

    def test_adds_a_shipping_fee_per_seller(self):
        get_user_model().objects.filter(pk=self.seller.pk).update(shipping_fee=3000, free_shipping_over=8000)
        get_user_model().objects.filter(pk=self.other.pk).update(shipping_fee=2500)
        pear = self.make_product('배', 100000, 5)
        Product.objects.filter(pk=pear.pk).update(created_by=self.other)
        self.add(pear)

        cart = self.add().data
        potato_id = cart['items'][1]['id']
        self.assertEqual(cart['sellers'], [
            {'seller': '푸른 농장', 'item_ids': [cart['items'][0]['id']], 'items_price': '100000.00',
             'shipping_fee': 2500, 'free_shipping_over': None},
            {'seller': '해뜰 농장', 'item_ids': [potato_id], 'items_price': '4000.00',
             'shipping_fee': 3000, 'free_shipping_over': 8000}])
        self.assertEqual((cart['shipping_fee'], cart['total_price']), (5500, '109500.00'))

        # 기준 금액에 딱 맞아도 무료
        cart = self.client.patch(f'{ITEMS_URL}{potato_id}/', {'quantity': 2}, format='json').data
        self.assertEqual((cart['shipping_fee'], cart['total_price']), (2500, '110500.00'))

    def test_other_peoples_carts_are_out_of_reach(self):
        item_url = f"{ITEMS_URL}{self.add().data['items'][0]['id']}/"
        self.client.force_authenticate(self.other)

        self.assertEqual(self.client.get(CART_URL).data['items'], [])
        self.assertEqual(self.client.patch(item_url, {'quantity': 2}, format='json').status_code, 404)
        self.assertEqual(self.client.delete(item_url).status_code, 404)

    def test_tells_when_an_item_can_no_longer_be_bought(self):
        self.add(quantity=3)
        for changes, words in (({'stock': 2}, '2개뿐'), ({'stock': 0}, '품절'), ({'is_active': False}, '판매가 끝난')):
            Product.objects.filter(pk=self.potato.pk).update(**changes)
            self.assertIn(words, self.client.get(CART_URL).data['items'][0]['problem'])
