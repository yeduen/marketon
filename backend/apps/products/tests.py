import io
import shutil
import tempfile

from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from PIL import Image
from rest_framework.test import APITestCase

from .models import Product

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

    def test_anonymous_user_gets_401(self):
        self.assertEqual(self.client.get(PRODUCTS_URL).status_code, 401)


class ProductWriteTests(APITestCase):
    def setUp(self):
        media_root = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, media_root, ignore_errors=True)
        media_settings = self.settings(MEDIA_ROOT=media_root)
        media_settings.enable()
        self.addCleanup(media_settings.disable)
        self.client.force_authenticate(get_user_model().objects.create_user(
            username='seller', email='seller@example.com', password='test-pass-123'))

    def create_product(self):
        """Send the same multipart fields as TestProductsPage.tsx, second image as main."""
        return self.client.post(PRODUCTS_URL, {
            'name': 'Apple', 'description': 'Red', 'price': '1000',
            'category': 'food', 'stock': '3', 'is_active': 'true',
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
