from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.db import connection
from django.test.utils import CaptureQueriesContext
from rest_framework.test import APITestCase

from apps.orders.models import Order, OrderItem
from apps.products.models import Product
from apps.reviews.models import Review

from .models import Wish

URL = '/api/wishes/'
IDS_URL = URL + 'ids/'


class WishTests(APITestCase):
    def setUp(self):
        users = get_user_model().objects
        self.buyer = users.create_user('buyer', 'buyer@example.com')
        self.other = users.create_user('other', 'other@example.com')
        self.seller = users.create_user('seller', 'seller@example.com', is_seller=True, shop_name='해뜰 농장')
        self.potato, self.pear, self.grape = (self.product(name) for name in ('감자', '배', '포도'))
        self.client.force_authenticate(self.buyer)

    def product(self, name):
        return Product.objects.create(
            name=name, description='-', price=4000, category='채소', stock=5, created_by=self.seller)

    def add(self, product):
        return self.client.put(f'{URL}{product.pk}/')

    def names(self):
        return [item['name'] for item in self.client.get(URL).data['results']]

    def test_wished_products_come_newest_first(self):
        self.assertEqual([self.add(product).status_code for product in (self.pear, self.potato)], [204, 204])
        self.assertEqual(self.names(), ['감자', '배'])
        self.assertCountEqual(self.client.get(IDS_URL).data, [self.pear.pk, self.potato.pk])
        # 상품 목록과 같은 모양
        product = self.client.get(URL).data['results'][0]
        self.assertEqual((product['seller']['name'], product['rating'], product['review_count']), ('해뜰 농장', None, 0))

    def test_adding_or_removing_twice_is_fine(self):
        self.assertEqual([self.add(self.pear).status_code for _ in range(2)], [204, 204])
        self.assertEqual(Wish.objects.count(), 1)
        self.assertEqual([self.client.delete(f'{URL}{self.pear.pk}/').status_code for _ in range(2)], [204, 204])
        self.assertEqual((self.names(), self.client.get(IDS_URL).data), ([], []))

    def test_wishes_are_mine_only(self):
        self.add(self.pear)
        self.client.force_authenticate(self.other)
        self.assertEqual((self.names(), self.client.get(IDS_URL).data), ([], []))
        self.client.delete(f'{URL}{self.pear.pk}/')
        self.assertEqual(Wish.objects.count(), 1)
        self.client.force_authenticate(None)
        self.assertEqual([self.client.get(URL).status_code, self.client.get(IDS_URL).status_code,
                          self.add(self.pear).status_code], [401] * 3)

    def test_hidden_products_are_left_out_until_they_return(self):
        self.add(self.pear)
        Product.objects.filter(pk=self.pear.pk).update(is_active=False)
        self.assertEqual((self.names(), self.client.get(IDS_URL).data), ([], []))
        Product.objects.filter(pk=self.pear.pk).update(is_active=True)
        self.assertEqual(self.names(), ['배'])

    def test_only_products_on_sale_can_be_wished(self):
        Product.objects.filter(pk=self.pear.pk).update(is_active=False)
        self.assertEqual(self.add(self.pear).status_code, 404)
        self.assertEqual(self.client.put(f'{URL}99999/').status_code, 404)

    def test_too_many_wishes_are_refused(self):
        with patch('apps.wishes.views.MAX_WISHES', 2):
            self.add(self.pear)
            self.add(self.potato)
            self.assertEqual(self.add(self.grape).status_code, 400)
            # 이미 찜한 것은 그대로 됨
            self.assertEqual(self.add(self.pear).status_code, 204)

    def test_rating_is_right_when_many_people_wish(self):
        for rating in (5, 4):
            order = Order.objects.create(
                buyer=self.other, seller=self.seller, recipient='김', phone='01011112222', postal_code='12345',
                address='나주시', total_price=4000, status='delivered')
            item = OrderItem.objects.create(order=order, product=self.pear, name='배', price=4000, quantity=1)
            Review.objects.create(user=self.other, product=self.pear, order_item=item, rating=rating, body='-')
        Wish.objects.bulk_create([Wish(user=user, product=self.pear) for user in (self.buyer, self.other, self.seller)])
        data = self.client.get(URL).data
        self.assertEqual((data['count'], data['results'][0]['rating'], data['results'][0]['review_count']), (1, 4.5, 2))

    def test_more_wishes_do_not_mean_more_queries(self):
        def queries():
            with CaptureQueriesContext(connection) as context:
                self.client.get(URL)
            return len(context)
        self.add(self.pear)
        before = queries()
        self.add(self.potato)
        self.add(self.grape)
        self.assertEqual(queries(), before)
