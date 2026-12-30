import io
import shutil
import tempfile

from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import CommandError, call_command
from PIL import Image
from rest_framework.test import APITestCase

from .models import Product, ProductImage

PRODUCTS_URL = '/api/products/'


class ProductListTests(APITestCase):
    def setUp(self):
        user = get_user_model().objects.create_user(
            username='seller', email='seller@example.com', password='test-pass-123')
        for i in range(3):
            Product.objects.create(
                name=f'Product {i}', description='-', price=1000, category='food',
                stock=1, created_by=user)

    def authenticate(self):
        token = self.client.post(
            '/api/auth/login/', {'username': 'seller', 'password': 'test-pass-123'},
            format='json').data['token']
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')

    def test_logged_in_user_gets_a_paginated_list(self):
        self.authenticate()

        response = self.client.get(PRODUCTS_URL, {'page': 1, 'page_size': 2})

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['count'], 3)
        self.assertEqual(len(response.data['results']), 2)


class PublicProductTests(APITestCase):
    def setUp(self):
        self.user = get_user_model().objects.create_user(
            username='seller', email='seller@example.com', password='test-pass-123')
        self.cheap = self.add('Lettuce', 3000, '채소류')
        self.pricey = self.add('Pork', 25000, '육류')
        self.hidden = self.add('Hidden', 1, '수산물', is_active=False)

    def add(self, name, price, category, **extra):
        return Product.objects.create(
            name=name, description='-', price=price, category=category,
            stock=1, created_by=self.user, **extra)

    def names(self, **params):
        return [p['name'] for p in self.client.get(PRODUCTS_URL, params).data['results']]

    def test_anonymous_user_sees_only_active_products(self):
        self.assertCountEqual(self.names(), ['Lettuce', 'Pork'])
        self.assertCountEqual(self.names(is_active='false'), [])
        self.assertEqual(self.client.get(f'{PRODUCTS_URL}{self.cheap.id}/').status_code, 200)
        self.assertEqual(self.client.get(f'{PRODUCTS_URL}{self.hidden.id}/').status_code, 404)

    def test_anonymous_user_does_not_see_the_sellers_login_id(self):
        response = self.client.get(f'{PRODUCTS_URL}{self.cheap.id}/')

        self.assertIsNone(response.data['created_by'])
        self.assertNotIn('seller', response.data['seller']['name'])

    def test_anonymous_user_cannot_write(self):
        detail = f'{PRODUCTS_URL}{self.cheap.id}/'

        self.assertEqual(self.client.post(PRODUCTS_URL, {}).status_code, 401)
        self.assertEqual(self.client.patch(detail, {'price': 1}).status_code, 401)
        self.assertEqual(self.client.delete(detail).status_code, 401)
        self.assertEqual(self.client.post(f'{detail}reorder-images/').status_code, 401)

    def test_products_can_be_ordered_by_price(self):
        self.assertEqual(self.names(ordering='price'), ['Lettuce', 'Pork'])
        self.assertEqual(self.names(ordering='-price'), ['Pork', 'Lettuce'])

    def test_unknown_ordering_is_ignored(self):
        self.assertEqual(self.names(ordering='created_by__password'), ['Pork', 'Lettuce'])

    def test_categories_are_listed_once_and_skip_hidden_products(self):
        self.add('Cabbage', 4000, '채소류')

        response = self.client.get(f'{PRODUCTS_URL}categories/')

        self.assertCountEqual(response.data, ['채소류', '육류'])


class ProductOwnerTests(APITestCase):
    def setUp(self):
        self.owner = self.add_user('owner')
        self.product = Product.objects.create(
            name='Apple', description='-', price=1000, category='food',
            stock=1, created_by=self.owner)
        # 파일 없이 경로만 저장 (이 테스트는 이미지 내용을 쓰지 않음)
        self.first, self.second = [
            ProductImage.objects.create(
                product=self.product, image=f'{order}.png', order=order, is_main=order == 0)
            for order in range(2)]
        self.detail = f'{PRODUCTS_URL}{self.product.id}/'

    def add_user(self, name, **extra):
        return get_user_model().objects.create_user(
            username=name, email=f'{name}@example.com', password='test-pass-123', **extra)

    def write_requests(self):
        """Every way to change an existing product, delete last."""
        body = {'name': 'Pear', 'description': '-', 'price': 1, 'category': 'food', 'stock': 1}
        second = self.second.id
        return [
            ('put', self.detail, body),
            ('patch', self.detail, {'price': 1}),
            ('patch', f'{self.detail}update-image/{second}/', {'alt_text': 'changed'}),
            ('post', f'{self.detail}set-main-image/{second}/', None),
            ('post', f'{self.detail}reorder-images/', []),
            ('delete', f'{self.detail}delete-image/{second}/', None),
            ('delete', self.detail, None),
        ]

    def assert_can_write(self, user):
        self.client.force_authenticate(user)
        for method, url, body in self.write_requests():
            with self.subTest(method=method, url=url):
                response = getattr(self.client, method)(url, body, format='json')
                self.assertIn(response.status_code, (200, 204), response.data)
        self.assertFalse(Product.objects.exists())

    def test_other_user_cannot_change_or_delete_the_product(self):
        self.client.force_authenticate(self.add_user('other'))

        for method, url, body in self.write_requests():
            with self.subTest(method=method, url=url):
                response = getattr(self.client, method)(url, body, format='json')
                self.assertEqual(response.status_code, 403)

        self.product.refresh_from_db()
        self.assertEqual((self.product.name, self.product.price), ('Apple', 1000))
        images = self.product.images.values_list('id', 'alt_text', 'is_main')
        self.assertEqual(list(images), [(self.first.id, '', True), (self.second.id, '', False)])

    def test_other_user_is_told_why(self):
        self.client.force_authenticate(self.add_user('other'))

        response = self.client.delete(self.detail)

        self.assertEqual(response.data['detail'], '상품을 등록한 사람과 관리자만 수정하거나 삭제할 수 있습니다.')

    def test_other_seller_can_still_view_and_add_products(self):
        other = self.add_user('other', is_seller=True, shop_name='옆 농장')
        self.client.force_authenticate(other)

        self.assertEqual(self.client.get(self.detail).status_code, 200)
        created = self.client.post(
            PRODUCTS_URL, {'name': 'Mine', 'price': 1, 'category': '채소류'}, format='json')
        self.assertEqual(created.status_code, 201, created.data)
        self.assertEqual(Product.objects.get(name='Mine').created_by, other)

    def test_owner_can_change_and_delete_the_product(self):
        self.assert_can_write(self.owner)

    def test_admin_can_change_and_delete_the_product(self):
        self.assert_can_write(self.add_user('staff', is_staff=True))


class SeedSampleProductsTests(APITestCase):
    def seed(self, *args):
        call_command('seed_sample_products', *args, stdout=io.StringIO())

    def test_adds_eleven_products_once(self):
        admin = get_user_model().objects.create_superuser(
            username='boss', email='boss@example.com', password='test-pass-123')

        self.seed()
        self.seed()

        self.assertEqual(Product.objects.count(), 11)
        self.assertEqual(set(Product.objects.values_list('created_by', flat=True)), {admin.id})
        tomato = self.client.get(PRODUCTS_URL, {'search': '토마토'}).data['results'][0]
        self.assertEqual(float(tomato['price']), 5000)
        self.assertTrue(tomato['image_url'].startswith('https://'))

    def test_keeps_a_product_the_user_already_edited(self):
        get_user_model().objects.create_superuser(
            username='boss', email='boss@example.com', password='test-pass-123')
        self.seed()
        Product.objects.filter(name='현미').update(price=9900)

        self.seed()

        self.assertEqual(Product.objects.get(name='현미').price, 9900)

    def test_without_an_owner_it_explains_what_to_do(self):
        with self.assertRaisesMessage(CommandError, 'createsuperuser'):
            self.seed()


class ProductWriteTests(APITestCase):
    def setUp(self):
        media_root = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, media_root, ignore_errors=True)
        media_settings = self.settings(MEDIA_ROOT=media_root)
        media_settings.enable()
        self.addCleanup(media_settings.disable)
        self.client.force_authenticate(get_user_model().objects.create_user(
            username='seller', email='seller@example.com', password='test-pass-123', is_seller=True, shop_name='해뜰 농장'))

    def create_product(self):
        """Send the same multipart fields as TestProductsPage.tsx, second image as main."""
        return self.client.post(PRODUCTS_URL, {
            'name': 'Apple', 'description': 'Red', 'price': '1000',
            'category': '과일류', 'stock': '3', 'is_active': 'true',
            'images[0]image': self.png('a.png'), 'images[0]alt_text': 'front',
            'images[0]order': '0', 'images[0]is_main': 'false',
            'images[1]image': self.png('b.png'), 'images[1]alt_text': 'back',
            'images[1]order': '1', 'images[1]is_main': 'true',
        }, format='multipart')

    def png(self, name):
        content = io.BytesIO()
        Image.new('RGB', (4, 3)).save(content, 'PNG')
        return SimpleUploadedFile(name, content.getvalue(), 'image/png')

    def test_create_saves_the_uploaded_images(self):
        response = self.create_product()

        self.assertEqual(response.status_code, 201, response.data)
        images = Product.objects.get().images.values_list('alt_text', 'order', 'is_main')
        self.assertEqual(list(images), [('front', 0, False), ('back', 1, True)])

    def test_create_returns_the_product_with_its_id(self):
        response = self.create_product()

        self.assertEqual(response.data.get('id'), Product.objects.get().id)
        self.assertEqual(response.data['image_count'], 2)

    def test_update_returns_the_product_with_its_id_and_images(self):
        self.create_product()
        product = Product.objects.get()

        response = self.client.patch(
            f'{PRODUCTS_URL}{product.id}/', {'name': 'Green apple'}, format='json')

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data.get('id'), product.id)
        self.assertEqual(response.data['name'], 'Green apple')
        self.assertEqual(response.data['image_count'], 2)

    def test_update_returns_the_replaced_images(self):
        self.create_product()
        product = Product.objects.get()

        response = self.client.patch(f'{PRODUCTS_URL}{product.id}/', {
            'images[0]image': self.png('c.png'), 'images[0]alt_text': 'new',
        }, format='multipart')

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data.get('id'), product.id)
        self.assertEqual([image['alt_text'] for image in response.data['images']], ['new'])
