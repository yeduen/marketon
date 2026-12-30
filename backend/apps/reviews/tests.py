import tempfile
from pathlib import Path

from django.contrib.auth import get_user_model
from django.db import connection
from django.test import override_settings
from django.test.utils import CaptureQueriesContext
from django.utils import timezone
from PIL import Image
from rest_framework.test import APITestCase

from apps.notifications.models import Notification
from apps.orders.models import Order, OrderItem
from apps.products.models import Product
from apps.refunds.tests import photo

from .models import Review

URL = '/api/reviews/'


class ReviewTests(APITestCase):
    def setUp(self):
        users = get_user_model().objects
        self.buyer = users.create_user('buyer', 'buyer@example.com')
        self.other = users.create_user('other', 'other@example.com')
        self.seller = users.create_user('seller', 'seller@example.com', is_seller=True, shop_name='해뜰 농장')
        self.seller2 = users.create_user('seller2', 'seller2@example.com', is_seller=True, shop_name='푸른 농장')
        self.admin = users.create_user('boss', 'boss@example.com', is_staff=True)
        self.potato = Product.objects.create(
            name='감자', description='-', price=4000, category='채소', stock=5, created_by=self.seller)
        media = tempfile.TemporaryDirectory()
        self.addCleanup(media.cleanup)
        self.media = Path(media.name)
        self.enterContext(override_settings(MEDIA_ROOT=media.name))

    def bought(self, buyer=None, product=None, status='delivered', **fields):
        """산 상품 한 줄"""
        product = product or self.potato
        order = Order.objects.create(
            buyer=buyer or self.buyer, seller=product.created_by, recipient='김구매', phone='01011112222',
            postal_code='12345', address='나주시', total_price=4000, status=status, **fields)
        return OrderItem.objects.create(order=order, product=product, name=product.name, price=4000, quantity=1)

    def write(self, item, user=None, **data):
        self.client.force_authenticate(user or self.buyer)
        return self.client.post(URL, {'order_item': item.pk, 'rating': 5, 'body': '달고 맛있어요', **data}, format='multipart')

    def see(self, url=URL, user=None, **params):
        self.client.force_authenticate(user)
        return self.client.get(url, params)

    def files(self):
        return [path for path in self.media.rglob('*') if path.is_file()]

    def test_buyer_reviews_a_delivered_product_and_anyone_can_read_it(self):
        response = self.write(self.bought(), rating=4)
        self.assertEqual(response.status_code, 201)

        response = self.see(product=self.potato.pk)
        self.assertEqual((response.status_code, response.data['count']), (200, 1))
        review = response.data['results'][0]
        self.assertEqual((review['rating'], review['body'], review['reply']), (4, '달고 맛있어요', ''))
        # 로그인 아이디는 다 보여주지 않음
        self.assertEqual(review['writer'], 'bu***')
        self.assertNotIn('order_item', review)

    def test_only_the_buyer_after_delivery_and_once(self):
        for item in (self.bought(status='received'), self.bought(status='shipped'), self.bought(status='cancelled'),
                     self.bought(buyer=self.other)):
            response = self.write(item)
            self.assertEqual((response.status_code, list(response.data)), (400, ['order_item']))
        item = self.bought()
        self.assertEqual([self.write(item).status_code for _ in range(2)], [201, 400])
        # 다시 사면 또 쓸 수 있음
        self.assertEqual(self.write(self.bought()).status_code, 201)
        self.client.force_authenticate(None)
        self.assertEqual(self.client.post(URL, {}).status_code, 401)

    def test_a_fully_refunded_buyer_can_still_review(self):
        item = self.bought(status='cancelled', delivered_at=timezone.now(), refund_amount=4000)
        self.assertEqual(self.write(item, rating=1).status_code, 201)

    def test_seller_cannot_review_their_own_product(self):
        self.assertEqual(self.write(self.bought(buyer=self.seller), self.seller).status_code, 400)

    def test_bad_input_is_explained(self):
        item = self.bought()
        for changes, field in (({'rating': 0}, 'rating'), ({'rating': 6}, 'rating'), ({'rating': ''}, 'rating'),
                               ({'body': ' '}, 'body'), ({'body': '가' * 1001}, 'body'),
                               ({'photos': [photo() for _ in range(4)]}, 'photos')):
            response = self.write(item, **changes)
            self.assertEqual((response.status_code, list(response.data)), (400, [field]))
        self.assertEqual((Review.objects.count(), self.files()), (0, []))

    def test_photos_are_shown_without_hidden_information(self):
        exif = Image.Exif()
        exif[0x010F] = 'my-phone'
        response = self.write(self.bought(), photos=[photo(exif=exif), photo()])
        self.assertEqual((response.status_code, len(response.data['photos'])), (201, 2))
        self.assertTrue(response.data['photos'][0].startswith('http'))
        self.assertTrue(all(b'my-phone' not in path.read_bytes() for path in self.files()))

    def test_writer_edits_and_only_writer_or_admin_deletes(self):
        url = f"{URL}{self.write(self.bought(), photos=[photo()]).data['id']}/"
        for user in (self.other, self.seller):
            self.client.force_authenticate(user)
            self.assertEqual(self.client.patch(url, {'body': '바꿈'}).status_code, 403)
            self.assertEqual(self.client.delete(url).status_code, 403)
        # 관리자도 남의 글을 고치지는 못함
        self.client.force_authenticate(self.admin)
        self.assertEqual(self.client.patch(url, {'body': '바꿈'}).status_code, 403)

        self.client.force_authenticate(self.buyer)
        response = self.client.patch(url, {'body': '조금 물렀어요', 'rating': 3})
        self.assertEqual((response.status_code, response.data['body'], response.data['rating']), (200, '조금 물렀어요', 3))
        with self.captureOnCommitCallbacks(execute=True):
            self.assertEqual(self.client.delete(url).status_code, 204)
        self.assertEqual((Review.objects.count(), self.files()), (0, []))
        self.assertFalse(Notification.objects.filter(user=self.buyer).exists())

    def test_edit_cannot_move_the_review_to_another_order(self):
        item = self.bought()
        review = self.write(item).data['id']
        self.client.patch(f'{URL}{review}/', {'order_item': self.bought().pk})
        self.assertEqual(Review.objects.get().order_item, item)

    def test_writer_is_told_when_admin_deletes(self):
        review = self.write(self.bought()).data['id']
        self.client.force_authenticate(self.admin)
        self.assertEqual(self.client.delete(f'{URL}{review}/').status_code, 204)
        note = Notification.objects.get(user=self.buyer)
        self.assertEqual((note.kind, note.link), ('review', '/my/inquiries'))

    def test_seller_replies_and_both_are_told(self):
        review = self.write(self.bought()).data['id']
        note = Notification.objects.get(user=self.seller)
        self.assertEqual((note.kind, note.link), ('review', '/seller/reviews'))
        url = f'{URL}{review}/reply/'
        for user in (self.buyer, self.seller2, self.admin):
            self.client.force_authenticate(user)
            self.assertEqual(self.client.post(url, {'reply': '고맙습니다'}).status_code, 403)

        self.client.force_authenticate(self.seller)
        self.assertEqual(self.client.post(url, {'reply': ' '}).status_code, 400)
        self.assertEqual(self.client.post(url, {'reply': '고맙습니다'}).data['reply'], '고맙습니다')
        self.assertEqual(self.client.post(url, {'reply': '정말 고맙습니다'}).data['reply'], '정말 고맙습니다')
        # 고친 것까지 알리지는 않음
        self.assertEqual(Notification.objects.get(user=self.buyer).link, '/my/reviews')

    def test_product_shows_average_and_count(self):
        for rating in (5, 4):
            self.write(self.bought(), rating=rating)
        for url in ('/api/products/', f'/api/products/{self.potato.pk}/'):
            data = self.see(url).data
            product = data['results'][0] if 'results' in data else data
            self.assertEqual((product['rating'], product['review_count']), (4.5, 2))
        Review.objects.all().delete()
        data = self.see(f'/api/products/{self.potato.pk}/').data
        self.assertEqual((data['rating'], data['review_count']), (None, 0))

    def test_list_needs_a_product_people_can_see(self):
        self.write(self.bought())
        self.assertEqual(self.see().data['count'], 0)
        self.assertEqual(self.see(product='x').data['count'], 0)
        Product.objects.update(is_active=False)
        self.assertEqual(self.see(product=self.potato.pk).data['count'], 0)
        self.assertEqual(self.see(product=self.potato.pk, user=self.seller).data['count'], 1)

    def test_my_page_lists_what_i_can_write_and_what_i_wrote(self):
        done, waiting = self.bought(), self.bought()
        self.bought(status='shipped')
        self.bought(buyer=self.other)
        self.write(done)
        data = self.see(URL + 'writable/', self.buyer).data
        self.assertEqual([item['id'] for item in data['results']], [waiting.pk])
        self.assertEqual((data['results'][0]['name'], data['results'][0]['product']), ('감자', self.potato.pk))
        data = self.see(URL + 'mine/', self.buyer).data
        self.assertEqual([(item['product_name'], item['can_edit']) for item in data['results']], [('감자', True)])
        self.assertEqual(self.see(URL + 'mine/', self.other).data['count'], 0)
        self.assertEqual([self.see(URL + name).status_code for name in ('mine/', 'writable/', 'received/')], [401] * 3)

    def test_seller_sees_reviews_of_their_products_and_admin_sees_all(self):
        answered = self.write(self.bought()).data['id']
        waiting = self.write(self.bought()).data['id']
        self.client.force_authenticate(self.seller)
        self.client.post(f'{URL}{answered}/reply/', {'reply': '네'})

        def ids(user, **params):
            return [item['id'] for item in self.see(URL + 'received/', user, **params).data['results']]
        self.assertEqual(ids(self.seller), [waiting, answered])
        self.assertEqual(ids(self.seller, waiting='true'), [waiting])
        self.assertEqual((ids(self.seller2), ids(self.buyer)), ([], []))
        self.assertEqual(ids(self.admin), [waiting, answered])
        item = self.see(URL + 'received/', self.admin).data['results'][0]
        self.assertEqual((item['can_reply'], item['can_delete'], item['can_edit']), (False, True, False))

    def test_order_shows_which_products_can_be_reviewed(self):
        self.bought(status='shipped')
        item = self.bought()

        def can(user, url='/api/orders/'):
            return [line['can_review'] for order in self.see(url, user).data['results'] for line in order['items']]
        self.assertEqual(can(self.buyer), [True, False])
        self.assertEqual(can(self.seller, '/api/orders/received/'), [False, False])
        self.write(item)
        self.assertEqual(can(self.buyer), [False, False])

    def test_more_reviews_do_not_mean_more_queries(self):
        def queries(url, user, **params):
            self.client.force_authenticate(user)
            with CaptureQueriesContext(connection) as context:
                self.client.get(url, params)
            return len(context)
        calls = ((URL, None, {'product': self.potato.pk}), (URL + 'mine/', self.buyer, {}),
                 (URL + 'received/', self.seller, {}), ('/api/orders/', self.buyer, {}))
        self.write(self.bought(), photos=[photo()])
        before = [queries(url, user, **params) for url, user, params in calls]
        for _ in range(3):
            self.write(self.bought(), photos=[photo()])
        self.assertEqual([queries(url, user, **params) for url, user, params in calls], before)
