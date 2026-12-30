import io
import shutil
import tempfile

from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from PIL import Image
from rest_framework.test import APITestCase

SHOP_URL = '/api/auth/shop/'


class ShopTests(APITestCase):
    def setUp(self):
        media = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, media)
        self.enterContext(override_settings(MEDIA_ROOT=media))
        users = get_user_model().objects
        self.seller = users.create_user('seller', 'seller@example.com', is_seller=True, phone_number='01012345678')
        self.other = users.create_user('other', 'other@example.com', is_seller=True, shop_name='푸른 농장')
        self.buyer = users.create_user('buyer', 'buyer@example.com')
        self.admin = users.create_user('boss', 'boss@example.com', is_staff=True)
        self.client.force_authenticate(self.seller)

    def save(self, **data):
        return self.client.patch(SHOP_URL, {'shop_name': '해뜰 농장', **data})

    def visit(self, seller):
        self.client.force_authenticate(None)
        return self.client.get(f'/api/auth/sellers/{seller.pk}/')

    def test_only_sellers_and_admins(self):
        for user, code in ((None, 401), (self.buyer, 403), (self.admin, 200)):
            self.client.force_authenticate(user)
            self.assertEqual((self.client.get(SHOP_URL).status_code, self.save().status_code), (code, code))

    def test_visitors_see_the_shop_but_nothing_private(self):
        picture = io.BytesIO()
        Image.new('RGB', (2, 2)).save(picture, 'PNG')
        response = self.save(shop_name='  해뜰   농장 ', shop_region='전남 나주시', shop_intro='30년째 배를 키웁니다.',
                             shop_photo=SimpleUploadedFile('farm.png', picture.getvalue(), 'image/png'), is_staff=True)
        self.assertEqual((response.status_code, response.data['shop_name']), (200, '해뜰 농장'))

        shop = self.visit(self.seller).data

        self.assertTrue(shop.pop('photo').startswith('http://testserver/media/'))
        self.assertEqual(shop, {
            'id': self.seller.pk, 'name': '해뜰 농장', 'region': '전남 나주시', 'intro': '30년째 배를 키웁니다.'})
        self.seller.refresh_from_db()
        self.assertFalse(self.seller.is_staff)

    def test_photo_can_be_removed_and_must_be_a_picture(self):
        self.seller.profile_image = 'farm.png'
        self.seller.save()

        bad = self.save(shop_photo=SimpleUploadedFile('farm.png', b'not a picture', 'image/png'))
        self.assertEqual((bad.status_code, list(bad.data)), (400, ['shop_photo']))
        self.assertIsNone(self.save(shop_photo='').data['shop_photo'])
        self.assertIsNone(self.visit(self.seller).data['photo'])

    def test_cannot_use_a_name_that_looks_like_someone_else(self):
        for name in ('', ' ', '푸른 농장', '푸른농장', '마켓온', '마켓 온 공식', 'marketON', '가' * 31):
            with self.subTest(name=name):
                response = self.save(shop_name=name)
                self.assertEqual((response.status_code, list(response.data)), (400, ['shop_name']))
        for _ in range(2):
            self.assertEqual(self.save().status_code, 200)
        self.client.force_authenticate(self.admin)
        self.assertEqual(self.save(shop_name='마켓온').status_code, 200)

    def test_people_who_do_not_sell_have_no_shop(self):
        self.assertEqual(self.visit(self.buyer).status_code, 404)
        self.other.is_active = False
        self.other.save()
        self.assertEqual(self.visit(self.other).status_code, 404)

    def test_a_seller_without_a_name_does_not_show_the_login_id(self):
        self.assertEqual(self.visit(self.admin).data['name'], '마켓온')
        self.assertNotIn('seller', self.visit(self.seller).data['name'])
