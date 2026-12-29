from importlib import import_module

from django.apps import apps
from django.contrib.auth import get_user_model
from rest_framework.test import APITestCase

from .models import Category, Product

CATEGORIES_URL = '/api/categories/'


class CategoryTests(APITestCase):
    def setUp(self):
        users = get_user_model().objects
        self.admin = users.create_user(
            username='boss', email='boss@example.com', password='test-pass-123', is_staff=True)
        self.member = users.create_user(
            username='member', email='member@example.com', password='test-pass-123')
        self.vegetables = Category.objects.get(name='채소류')

    def url(self, category):
        return f'{CATEGORIES_URL}{category.id}/'

    def add_product(self, category, **extra):
        return Product.objects.create(
            name='상추', description='-', price=1000, category=category, stock=1,
            created_by=self.member, **extra)

    def test_anyone_can_list_the_default_categories_in_order(self):
        response = self.client.get(CATEGORIES_URL)

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            [c['name'] for c in response.data],
            ['채소류', '과일류', '곡물류', '수산물', '육류', '가공식품'])

    def test_default_colors_are_dark_enough_for_white_text(self):
        def light(channel):
            channel /= 255
            return channel / 12.92 if channel <= 0.03928 else ((channel + 0.055) / 1.055) ** 2.4

        for category in Category.objects.all():
            red, green, blue = (light(int(category.color[i:i + 2], 16)) for i in (1, 3, 5))
            contrast = 1.05 / (0.2126 * red + 0.7152 * green + 0.0722 * blue + 0.05)
            with self.subTest(name=category.name, color=category.color):
                self.assertGreaterEqual(contrast, 4.5)

    def test_new_colors_leave_a_color_chosen_by_the_admin_alone(self):
        fruit = Category.objects.get(name='과일류')
        Category.objects.filter(pk=self.vegetables.pk).update(color='#4CAF50')
        Category.objects.filter(pk=fruit.pk).update(color='#123abc')

        import_module('apps.products.migrations.0005_season_colors').use_season_colors(apps, None)

        self.vegetables.refresh_from_db()
        fruit.refresh_from_db()
        self.assertEqual((self.vegetables.color, fruit.color), ('#27804A', '#123abc'))

    def test_only_admin_can_change_categories(self):
        for user, expected in ((None, 401), (self.member, 403)):
            self.client.force_authenticate(user)
            with self.subTest(user=user):
                self.assertEqual(self.client.post(CATEGORIES_URL, {'name': '버섯류'}).status_code, expected)
                self.assertEqual(
                    self.client.patch(self.url(self.vegetables), {'name': '채소'}).status_code, expected)
                self.assertEqual(self.client.delete(self.url(self.vegetables)).status_code, expected)
        self.assertEqual(Category.objects.count(), 6)

    def test_admin_can_add_a_category_at_the_end(self):
        self.client.force_authenticate(self.admin)

        response = self.client.post(CATEGORIES_URL, {'name': '버섯류', 'emoji': '🍄', 'color': '#123abc'})

        self.assertEqual(response.status_code, 201, response.data)
        self.assertEqual(self.client.get(CATEGORIES_URL).data[-1]['name'], '버섯류')

    def test_renaming_a_category_moves_its_products(self):
        product = self.add_product('채소류')
        other = self.add_product('과일류')
        self.client.force_authenticate(self.admin)

        response = self.client.patch(self.url(self.vegetables), {'name': '채소'})

        self.assertEqual(response.status_code, 200, response.data)
        product.refresh_from_db()
        other.refresh_from_db()
        self.assertEqual((product.category, other.category), ('채소', '과일류'))

    def test_category_with_products_cannot_be_deleted(self):
        self.add_product('채소류', is_active=False)
        self.client.force_authenticate(self.admin)

        self.assertEqual(self.client.delete(self.url(self.vegetables)).status_code, 400)
        self.assertTrue(Category.objects.filter(name='채소류').exists())

        Product.objects.all().delete()
        self.assertEqual(self.client.delete(self.url(self.vegetables)).status_code, 204)

    def test_duplicate_name_and_bad_color_are_rejected(self):
        self.client.force_authenticate(self.admin)

        self.assertIn('name', self.client.post(CATEGORIES_URL, {'name': '과일류'}).data)
        self.assertIn('color', self.client.post(CATEGORIES_URL, {'name': '버섯류', 'color': 'red'}).data)

    def test_product_count_is_shown_to_admin_only(self):
        self.add_product('채소류', is_active=False)

        self.assertIsNone(self.client.get(CATEGORIES_URL).data[0]['products_count'])
        self.client.force_authenticate(self.admin)
        self.assertEqual(self.client.get(CATEGORIES_URL).data[0]['products_count'], 1)


class AdminFlagTests(APITestCase):
    def test_login_and_profile_tell_whether_the_user_is_admin(self):
        for username, is_staff in (('boss', True), ('member', False)):
            get_user_model().objects.create_user(
                username=username, email=f'{username}@example.com', password='test-pass-123', is_staff=is_staff)
            with self.subTest(username=username):
                login = self.client.post(
                    '/api/auth/login/', {'username': username, 'password': 'test-pass-123'}).data
                self.assertIs(login['user']['is_staff'], is_staff)
                profile = self.client.get(
                    '/api/auth/profile/', HTTP_AUTHORIZATION=f"Bearer {login['token']}").data
                self.assertIs(profile['is_staff'], is_staff)
