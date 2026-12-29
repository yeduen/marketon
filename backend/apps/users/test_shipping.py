from django.contrib.auth import get_user_model
from rest_framework.test import APITestCase

from apps.products.models import Product

SHIPPING_URL = '/api/auth/shipping/'


class ShippingSettingsTests(APITestCase):
    def setUp(self):
        users = get_user_model().objects
        self.seller = users.create_user('seller', 'seller@example.com', is_seller=True)
        self.buyer = users.create_user('buyer', 'buyer@example.com')
        self.admin = users.create_user('boss', 'boss@example.com', is_staff=True)

    def save(self, **data):
        return self.client.patch(SHIPPING_URL, data, format='json')

    def test_only_sellers_and_admins(self):
        self.assertEqual(self.client.get(SHIPPING_URL).status_code, 401)
        for user, code in ((self.buyer, 403), (self.seller, 200), (self.admin, 200)):
            self.client.force_authenticate(user)
            self.assertEqual(self.client.get(SHIPPING_URL).status_code, code)
            self.assertEqual(self.save(shipping_fee=3000).status_code, code)

    def test_saves_only_my_own_settings(self):
        self.client.force_authenticate(self.seller)
        self.assertEqual(self.client.get(SHIPPING_URL).data, {'shipping_fee': 0, 'free_shipping_over': None})

        response = self.save(shipping_fee=3000, free_shipping_over=30000, is_staff=True)

        self.assertEqual((response.status_code, response.data),
                         (200, {'shipping_fee': 3000, 'free_shipping_over': 30000}))
        self.seller.refresh_from_db()
        self.admin.refresh_from_db()
        self.assertEqual((self.seller.shipping_fee, self.seller.is_staff, self.admin.shipping_fee), (3000, False, 0))
        self.assertIsNone(self.save(free_shipping_over=None).data['free_shipping_over'])

    def test_rejects_bad_amounts(self):
        self.client.force_authenticate(self.seller)
        for data in ({'shipping_fee': -1}, {'shipping_fee': 100001}, {'shipping_fee': None}, {'shipping_fee': 'x'},
                     {'free_shipping_over': 0}, {'free_shipping_over': 100000001}):
            with self.subTest(data=data):
                response = self.save(**data)
                self.assertEqual((response.status_code, list(response.data)), (400, list(data)))

    def test_visitors_see_the_fee_on_the_product(self):
        product = Product.objects.create(
            name='감자', description='-', price=4000, category='채소', stock=5, created_by=self.seller)
        self.client.force_authenticate(self.seller)
        self.save(shipping_fee=3000, free_shipping_over=30000)
        self.client.force_authenticate(None)
        data = self.client.get(f'/api/products/{product.id}/').data
        self.assertEqual((data['shipping_fee'], data['free_shipping_over'], data['created_by']), (3000, 30000, None))
