from django.contrib.auth import get_user_model
from rest_framework.test import APITestCase

from .models import Product

PRODUCTS_URL = '/api/products/'
USERS_URL = '/api/auth/users/'


def add_user(name, **extra):
    return get_user_model().objects.create_user(
        username=name, email=f'{name}@example.com', password='test-pass-123', **extra)


class SellerProductTests(APITestCase):
    def setUp(self):
        self.seller = add_user('seller', is_seller=True, shop_name='해뜰 농장')
        self.member = add_user('member')
        self.admin = add_user('boss', is_staff=True)

    def post(self, user, **changes):
        self.client.force_authenticate(user)
        return self.client.post(PRODUCTS_URL, {
            'name': '상추', 'price': 3000, 'category': '채소류', 'stock': 5, **changes}, format='json')

    def test_seller_and_admin_can_add_products(self):
        for user in (self.seller, self.admin):
            with self.subTest(user=user):
                response = self.post(user, name=user.username)
                self.assertEqual(response.status_code, 201, response.data)
                self.assertEqual(Product.objects.get(name=user.username).created_by, user)

    def test_member_who_is_not_a_seller_cannot_add_products(self):
        response = self.post(self.member)

        self.assertEqual(response.status_code, 403)
        self.assertEqual(response.data['detail'], '입점한 판매자와 관리자만 상품을 등록할 수 있습니다.')
        self.assertFalse(Product.objects.exists())

    def test_unknown_category_and_negative_price_are_rejected(self):
        self.assertIn('category', self.post(self.seller, category='없는 카테고리').data)
        self.assertIn('price', self.post(self.seller, price=-1).data)

    def test_product_in_a_removed_category_can_still_be_edited(self):
        product = Product.objects.create(
            name='옛 상품', description='-', price=1, category='옛 카테고리', created_by=self.seller)
        self.client.force_authenticate(self.seller)

        response = self.client.patch(
            f'{PRODUCTS_URL}{product.id}/', {'price': 2, 'category': '옛 카테고리'}, format='json')

        self.assertEqual(response.status_code, 200, response.data)

    def test_hidden_products_are_visible_only_to_their_owner_and_admin(self):
        self.post(self.seller, is_active=False)
        other = add_user('other', is_seller=True)

        for user, expected in ((None, 0), (self.member, 0), (other, 0), (self.seller, 1), (self.admin, 1)):
            self.client.force_authenticate(user)
            with self.subTest(user=user):
                self.assertEqual(self.client.get(PRODUCTS_URL).data['count'], expected)

    def test_mine_lists_only_my_products(self):
        self.post(self.seller, name='판매자 상품')
        self.post(self.admin, name='관리자 상품')

        self.client.force_authenticate(self.seller)
        names = [p['name'] for p in self.client.get(PRODUCTS_URL, {'mine': 'true'}).data['results']]
        self.assertEqual(names, ['판매자 상품'])

        self.client.force_authenticate(None)
        self.assertEqual(self.client.get(PRODUCTS_URL, {'mine': 'true'}).data['count'], 0)

    def test_can_edit_is_true_only_for_owner_and_admin(self):
        self.post(self.seller)

        for user, expected in ((None, False), (self.member, False), (self.seller, True), (self.admin, True)):
            self.client.force_authenticate(user)
            with self.subTest(user=user):
                self.assertIs(self.client.get(PRODUCTS_URL).data['results'][0]['can_edit'], expected)


class SellerManagementTests(APITestCase):
    def setUp(self):
        self.member = add_user('member')
        self.admin = add_user('boss', is_staff=True)
        self.detail = f'{USERS_URL}{self.member.id}/'

    def test_only_admin_can_see_and_change_members(self):
        for user, expected in ((None, 401), (self.member, 403)):
            self.client.force_authenticate(user)
            with self.subTest(user=user):
                self.assertEqual(self.client.get(USERS_URL).status_code, expected)
                self.assertEqual(self.client.patch(self.detail, {'is_seller': True}).status_code, expected)
        self.member.refresh_from_db()
        self.assertFalse(self.member.is_seller)

    def test_admin_can_make_a_member_a_seller(self):
        self.client.force_authenticate(self.admin)

        response = self.client.patch(self.detail, {'is_seller': True}, format='json')

        self.assertEqual(response.status_code, 200, response.data)
        self.member.refresh_from_db()
        self.assertTrue(self.member.is_seller)

    def test_nothing_but_the_seller_flag_can_be_changed(self):
        self.client.force_authenticate(self.admin)

        self.client.patch(
            self.detail, {'is_staff': True, 'is_superuser': True, 'username': 'x', 'password': 'x'}, format='json')

        self.member.refresh_from_db()
        self.assertEqual((self.member.is_staff, self.member.is_superuser, self.member.username),
                         (False, False, 'member'))
        self.assertTrue(self.member.check_password('test-pass-123'))
        self.assertEqual(self.client.delete(self.detail).status_code, 405)

    def test_admin_approves_or_declines_a_seller_request(self):
        for change, is_seller in (({'is_seller': True}, True), ({'seller_requested': False}, False)):
            with self.subTest(change=change):
                get_user_model().objects.filter(pk=self.member.pk).update(is_seller=False, seller_requested=True)
                self.client.force_authenticate(self.admin)
                self.assertEqual(self.client.get(USERS_URL).data['results'][0]['id'], self.member.id)

                response = self.client.patch(self.detail, change, format='json')

                self.assertEqual(
                    (response.data['is_seller'], response.data['seller_requested']), (is_seller, False))

    def test_members_can_be_searched(self):
        self.client.force_authenticate(self.admin)

        response = self.client.get(USERS_URL, {'search': 'memb'})

        self.assertEqual([u['username'] for u in response.data['results']], ['member'])
        self.assertNotIn('password', response.data['results'][0])

    def test_profile_tells_whether_the_user_is_a_seller(self):
        self.client.force_authenticate(self.member)

        self.assertIs(self.client.get('/api/auth/profile/').data['is_seller'], False)
