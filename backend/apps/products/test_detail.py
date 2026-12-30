import io
import json
import shutil
import tempfile
from unittest.mock import patch

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from PIL import Image
from rest_framework.test import APITestCase

from .models import Category, Product
from .test_sellers import PRODUCTS_URL, add_user


def picture(name='a.png', kind='PNG'):
    content = io.BytesIO()
    Image.new('RGB', (2, 2)).save(content, kind)
    return SimpleUploadedFile(name, content.getvalue())


class DetailPageTests(APITestCase):
    """상품의 상세페이지: 판매자가 순서대로 쌓은 글과 사진"""
    def setUp(self):
        media = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, media)
        self.enterContext(override_settings(MEDIA_ROOT=media))
        self.seller = add_user('seller', is_seller=True, shop_name='해뜰 농장', shop_region='전남 나주시')
        self.client.force_authenticate(self.seller)
        response = self.create([{'text': '첫 글'}, {'file': 'one'}, {'text': '끝 글\n둘째 줄'}], one=picture())
        self.assertEqual(response.status_code, 201, response.data)
        self.created = response.data
        self.url = f"{PRODUCTS_URL}{response.data['id']}/"

    def create(self, detail, **files):
        return self.client.post(PRODUCTS_URL, {
            'name': '배', 'price': 3000, 'category': Category.objects.first().name, 'stock': 5, 'is_active': True,
            'detail': json.dumps(detail), **files})

    def change(self, detail, **files):
        return self.client.patch(self.url, {'detail': json.dumps(detail), **files})

    def shown(self):
        return [block['text'] or bool(block['image_url']) for block in self.client.get(self.url).data['detail']]

    def test_visitors_see_the_blocks_in_order(self):
        self.client.force_authenticate(None)

        self.assertEqual(self.shown(), ['첫 글', True, '끝 글\n둘째 줄'])
        self.assertEqual(self.client.get(self.url).data['detail'], self.created['detail'])
        self.assertNotIn('detail', self.client.get(PRODUCTS_URL).data['results'][0])

    def test_editing_keeps_reorders_and_removes_blocks(self):
        photo = self.created['detail'][1]

        response = self.change([{'file': 'new'}, {'text': ' '}, {'id': photo['id']}], new=picture('b.jpg', 'JPEG'))

        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(len(response.data['detail']), 2)
        self.assertEqual(response.data['detail'][1], photo)
        self.assertEqual(self.change([]).data['detail'], [])

    def test_editing_something_else_keeps_the_detail_page(self):
        self.client.patch(self.url, {'price': 5000}, format='json')

        self.assertEqual(self.shown(), ['첫 글', True, '끝 글\n둘째 줄'])

    def test_bad_blocks_change_nothing(self):
        other = self.create([{'file': 'x'}], x=picture()).data['detail'][0]['id']
        mine = self.created['detail'][1]['id']
        text_block = self.created['detail'][0]['id']
        for detail in ('글', {}, ['글'], [{}], [{'text': 1}], [{'text': '가' * 5001}], [{'file': 'missing'}],
                       [{'id': other}], [{'id': text_block}], [{'id': 'x'}], [{'id': [1]}], [{'id': mine}, {'id': mine}],
                       [{'text': '글'}] * 31):
            with self.subTest(detail=str(detail)[:40]):
                response = self.change(detail)
                self.assertEqual((response.status_code, list(response.data)), (400, ['detail']))
        self.assertEqual(self.shown(), ['첫 글', True, '끝 글\n둘째 줄'])

    def test_photos_must_be_pictures_of_a_reasonable_size(self):
        for file in (SimpleUploadedFile('a.png', b'<svg/>'), picture('a.bmp', 'BMP')):
            response = self.change([{'file': 'new'}], new=file)
            self.assertEqual((response.status_code, list(response.data)), (400, ['detail']))
        with patch('apps.products.detail.MAX_PHOTO_SIZE', 10):
            self.assertIn('MB', self.change([{'file': 'new'}], new=picture()).data['detail'][0])

    def test_only_the_owner_can_change_it(self):
        self.client.force_authenticate(add_user('rival', is_seller=True, shop_name='옆 농장'))
        self.assertEqual(self.change([]).status_code, 403)


class SellerShownTests(APITestCase):
    def setUp(self):
        self.seller = add_user('seller', is_seller=True, shop_name='해뜰 농장', shop_region='전남 나주시')
        self.rival = add_user('rival', is_seller=True)
        for user, name in ((self.seller, '배'), (self.rival, '사과')):
            Product.objects.create(name=name, description='-', price=1, category='과일류', stock=1, created_by=user)

    def test_visitors_see_who_sells_each_product(self):
        products = self.client.get(PRODUCTS_URL).data['results']

        self.assertEqual([p['seller']['name'] for p in products], ['이름을 정하지 않은 판매자', '해뜰 농장'])
        self.assertEqual(
            products[1]['seller'], {'id': self.seller.pk, 'name': '해뜰 농장', 'region': '전남 나주시'})
        self.assertIsNone(products[1]['created_by'])

    def test_lists_one_sellers_products(self):
        def names(seller):
            return [p['name'] for p in self.client.get(PRODUCTS_URL, {'seller': seller}).data['results']]

        self.assertEqual(names(self.seller.pk), ['배'])
        self.assertEqual(names('x'), [])

    def test_a_seller_needs_a_shop_name_before_adding_products(self):
        self.client.force_authenticate(self.rival)
        product = {'name': '감', 'price': 1, 'category': Category.objects.first().name, 'stock': 1}

        response = self.client.post(PRODUCTS_URL, product, format='json')
        self.assertEqual((response.status_code, str(response.data['detail'][0])),
                         (400, '상점 이름을 먼저 정해주세요.'))

        self.rival.shop_name = '옆 농장'
        self.rival.save()
        self.assertEqual(self.client.post(PRODUCTS_URL, product, format='json').status_code, 201)
