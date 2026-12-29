import shutil
import tempfile
from datetime import date, datetime
from io import BytesIO
from pathlib import Path
from unittest.mock import patch

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from PIL import Image

from apps.orders.models import Order
from apps.payments.tests import ORDERS_URL, PaymentTestCase
from apps.settlements.rules import SEOUL

from .models import RefundRequest


def photo(name='a.jpg', size=(40, 30), kind='JPEG', **options):
    data = BytesIO()
    Image.new('RGB', size, 'brown').save(data, kind, **options)
    return SimpleUploadedFile(name, data.getvalue(), 'image/jpeg')


class RefundTests(PaymentTestCase):
    def setUp(self):
        super().setUp()
        get_user_model().objects.filter(pk=self.seller.pk).update(shipping_fee=3000)
        folder = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, folder, True)
        changed = override_settings(PRIVATE_MEDIA_ROOT=folder)
        changed.enable()
        self.addCleanup(changed.disable)
        # 2027-01-07 목요일. 월요일에 배송 완료된 주문은 정산할 수 있음
        patcher = patch('apps.settlements.rules.today', return_value=date(2027, 1, 7))
        patcher.start()
        self.addCleanup(patcher.stop)

    def sell(self, status='delivered', quantity=2):
        """감자 4000원짜리 quantity개와 배송비 3000원을 결제한 주문"""
        self.client.force_authenticate(self.buyer)
        self.put(self.potato, quantity)
        order = Order.objects.get(pk=self.order(4000 * quantity + 3000).data[0]['id'])
        Order.objects.filter(pk=order.pk).update(
            status=status, delivered_at=datetime(2027, 1, 4, 12, tzinfo=SEOUL) if status == 'delivered' else None)
        return order

    def ask(self, order, user=None, **changes):
        self.client.force_authenticate(user or self.buyer)
        data = {'reason': 'damaged', 'detail': '감자가 상했습니다.', 'photos': [photo()], **changes}
        return self.client.post(f'{ORDERS_URL}{order.pk}/refund/', data, format='multipart')

    def act(self, user, order, name, **data):
        self.client.force_authenticate(user)
        return self.client.post(f'{ORDERS_URL}{order.pk}/refund/{name}/', data, format='json')

    def see(self, user, order):
        self.client.force_authenticate(user)
        return self.client.get(f'{ORDERS_URL}{order.pk}/').data

    def refunded(self):
        return [call[2]['cancelAmount'] for call in self.toss.calls if call[1].endswith('/cancel')]

    def test_buyer_asks_with_photos_and_everyone_involved_sees_it(self):
        order = self.sell()
        self.assertTrue(self.see(self.buyer, order)['can_request_refund'])
        self.assertFalse(self.see(self.seller, order)['can_request_refund'])

        response = self.ask(order, photos=[photo(), photo('b.png', kind='PNG')])

        self.assertEqual(response.status_code, 201, response.data)
        self.assertFalse(response.data['can_request_refund'])
        for user, approve, reject in ((self.buyer, False, False), (self.seller, True, False), (self.admin, True, True)):
            request = self.see(user, order)['refund_request']
            self.assertEqual((request['reason_label'], request['detail'], request['status'], len(request['photos'])),
                             ('상함·파손', '감자가 상했습니다.', 'requested', 2))
            self.assertEqual((request['can_approve'], request['can_reject']), (approve, reject))
        self.assertEqual(self.refunded(), [])

    def test_only_the_buyer_can_ask_and_only_between_shipping_and_payout(self):
        for status in ('received', 'preparing', 'cancelled'):
            self.assertEqual(self.ask(self.sell(status, 1)).status_code, 400)
        self.potato.stock = 5
        self.potato.save()
        order = self.sell('shipped')
        self.assertEqual(self.ask(order, user=self.other).status_code, 404)
        self.assertEqual(self.ask(order, user=self.seller).status_code, 403)
        self.client.force_authenticate(None)
        self.assertEqual(self.client.post(f'{ORDERS_URL}{order.pk}/refund/').status_code, 401)
        self.assertEqual(self.ask(order).status_code, 201)
        self.assertEqual(self.ask(order).status_code, 400)

        settled = self.sell(quantity=1)
        self.save_account()
        self.assertEqual(self.pay_out(6600).status_code, 201)
        self.assertFalse(self.see(self.buyer, settled)['can_request_refund'])
        self.assertEqual(self.ask(settled).status_code, 400)
        # 결제 기능이 생기기 전의 주문은 돌려줄 돈이 없음
        unpaid = Order.objects.create(buyer=self.buyer, seller=self.seller, total_price=4000, status='delivered')
        self.assertEqual(self.ask(unpaid).status_code, 400)

    def test_what_must_be_filled_in(self):
        order = self.sell()
        fake = SimpleUploadedFile('a.jpg', b'<script>', 'image/jpeg')
        for field, value in (('reason', 'changed_mind'), ('detail', ' '), ('photos', []), ('photos', [fake]),
                             ('photos', [photo() for _ in range(4)])):
            with self.subTest(field=field):
                response = self.ask(order, **{field: value})
                self.assertEqual((response.status_code, list(response.data)), (400, [field]))
        self.assertFalse(Order.objects.get(pk=order.pk).refund_open)
        # 오지 않은 상품은 찍을 수 없음
        self.assertEqual(self.ask(order, reason='missing', photos=[]).status_code, 201)

    def test_photos_are_private_and_lose_their_location(self):
        exif = Image.Exif()
        exif[0x010F] = 'SecretPhone'
        order = self.sell()
        shown = self.ask(order, photos=[photo(size=(4000, 100), exif=exif)]).data['refund_request']['photos'][0]
        url = f'{ORDERS_URL}{order.pk}/refund/photos/{shown}/'

        for user, status in ((None, 401), (self.other, 404), (self.seller2, 404), (self.buyer, 200), (self.seller, 200), (self.admin, 200)):
            self.client.force_authenticate(user)
            self.assertEqual(self.client.get(url).status_code, status)
        response = self.client.get(url)
        data = b''.join(response.streaming_content)
        self.assertEqual((response['Content-Type'], response['Cache-Control']), ('image/jpeg', 'private, no-store'))
        self.assertNotIn(b'SecretPhone', data)
        self.assertEqual(max(Image.open(BytesIO(data)).size), 1600)
        self.assertTrue(any(Path(settings.PRIVATE_MEDIA_ROOT).rglob('*.jpg')))
        # 다른 주문의 주소로는 열 수 없음
        other = self.sell(quantity=1)
        self.assertEqual(self.client.get(f'{ORDERS_URL}{other.pk}/refund/photos/{shown}/').status_code, 404)

    def test_seller_approves_a_full_refund(self):
        order = self.sell()
        self.ask(order)

        response = self.act(self.seller, order, 'approve', amount=11000)

        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual((response.data['status'], response.data['status_label'], response.data['refund_status'], response.data['refund_amount']),
                         ('cancelled', '환불됨', 'done', 11000))
        self.assertEqual((response.data['refund_request']['status'], self.refunded()), ('approved', [11000]))
        # 신선식품은 다시 팔 수 없으므로 재고는 그대로임
        self.assertEqual(self.stock(self.potato), 3)
        self.assertEqual(self.stages()['ready']['count'], 0)
        self.assertEqual(self.act(self.admin, order, 'approve', amount=11000).status_code, 400)
        self.assertEqual(self.refunded(), [11000])

    def test_a_partial_refund_lowers_the_payout_and_commission(self):
        order = self.sell()
        self.ask(order)
        self.assertEqual((self.stages()['held']['count'], self.stages()['ready']['count']), (1, 0))

        response = self.act(self.seller, order, 'approve', amount=3000)

        self.assertEqual((response.data['status'], response.data['refund_status'], response.data['refund_amount']),
                         ('delivered', 'done', 3000))
        # 상품값 8000원에서 3000원을 돌려줬으므로 5000원의 10%만 뗌
        self.assertEqual(self.stages()['ready'], {
            'count': 1, 'items_total': 5000, 'shipping_total': 3000, 'commission': 500, 'amount': 7500})
        self.save_account()
        self.assertEqual(self.pay_out(7500).status_code, 201)

    def test_a_refund_above_the_item_price_comes_out_of_shipping(self):
        order = self.sell()
        self.ask(order)
        self.act(self.admin, order, 'approve', amount=10000)
        self.assertEqual(self.stages()['ready'], {
            'count': 1, 'items_total': 0, 'shipping_total': 1000, 'commission': 0, 'amount': 1000})

    def test_a_partly_refunded_parcel_can_still_be_delivered(self):
        order = self.sell('shipped')
        self.ask(order, reason='wrong')
        self.act(self.seller, order, 'approve', amount=1000)
        self.client.force_authenticate(self.seller)
        response = self.client.post(f'{ORDERS_URL}{order.pk}/status/', {'status': 'delivered'}, format='json')
        self.assertEqual((response.status_code, response.data['refund_amount']), (200, 1000))

    def test_bad_amounts_are_rejected(self):
        order = self.sell()
        self.ask(order)
        for amount in (0, -1, 11001, 'x', None):
            self.assertEqual(self.act(self.seller, order, 'approve', amount=amount).status_code, 400)
        self.assertEqual((self.refunded(), RefundRequest.objects.get().status), ([], 'requested'))

    def test_seller_can_only_object_and_admin_decides(self):
        order = self.sell()
        self.assertEqual(self.act(self.seller, order, 'object', opinion='-').status_code, 400)
        self.ask(order)
        self.assertEqual(self.act(self.seller, order, 'reject', reason='-').status_code, 403)
        for user in (self.buyer, self.seller2):
            for name in ('approve', 'reject', 'object'):
                self.assertIn(self.act(user, order, name, amount=1, reason='-', opinion='-').status_code, (403, 404))
        self.assertEqual(self.act(self.seller, order, 'object', opinion=' ').status_code, 400)
        response = self.act(self.seller, order, 'object', opinion='보낼 때는 멀쩡했습니다.')
        self.assertEqual((response.status_code, response.data['refund_request']['status']), (200, 'requested'))

        self.assertEqual(self.act(self.admin, order, 'reject', reason='').status_code, 400)
        response = self.act(self.admin, order, 'reject', reason='사진에서 상한 곳을 찾지 못했습니다.')

        request = self.see(self.buyer, order)['refund_request']
        self.assertEqual((request['status'], request['opinion'], request['decision_reason']),
                         ('rejected', '보낼 때는 멀쩡했습니다.', '사진에서 상한 곳을 찾지 못했습니다.'))
        self.assertEqual((self.refunded(), self.stages()['ready']['amount']), ([], 10200))
        for name in ('approve', 'reject', 'object'):
            self.assertEqual(self.act(self.admin, order, name, amount=1, reason='-', opinion='-').status_code, 400)

    def test_an_open_request_blocks_the_payout_even_if_the_admin_releases_the_hold(self):
        order = self.sell()
        self.save_account()
        self.ask(order)
        self.client.force_authenticate(self.admin)
        self.client.post('/api/settlements/hold/', {'order': order.pk, 'held': False}, format='json')
        self.assertEqual(self.pay_out(10200).status_code, 400)
        shown = self.client.get('/api/settlements/due/').data['sellers'][0]['orders'][0]
        self.assertEqual((shown['state'], shown['refund_open']), ('held', True))

    def test_the_admins_own_hold_stays_after_a_partial_refund(self):
        order = self.sell()
        self.client.force_authenticate(self.admin)
        self.client.post('/api/settlements/hold/', {'order': order.pk, 'held': True}, format='json')
        self.ask(order)
        self.act(self.seller, order, 'approve', amount=1000)
        self.assertEqual(self.stages()['held']['count'], 1)

    def test_an_unanswered_partial_refund_is_retried_once(self):
        order = self.sell()
        self.ask(order)
        self.toss.troubles = ['lost']
        self.assertEqual(self.act(self.seller, order, 'approve', amount=3000).data['refund_status'], 'pending')

        self.client.force_authenticate(self.buyer)
        self.client.get(ORDERS_URL)

        self.assertEqual(self.see(self.buyer, order)['refund_status'], 'done')
        self.assertEqual(next(iter(self.toss.payments.values()))['balanceAmount'], 8000)

    def test_open_requests_are_counted_and_listed(self):
        order = self.sell()
        self.sell(quantity=1)
        self.ask(order)
        for user, count in ((self.seller, 1), (self.seller2, 0), (self.admin, 1)):
            self.client.force_authenticate(user)
            self.assertEqual(self.client.get(f'{ORDERS_URL}summary/').data['refund'], count)
            listed = self.client.get(f'{ORDERS_URL}received/', {'status': 'refund'}).data['results']
            self.assertEqual([o['id'] for o in listed], [order.pk][:count])

    def stages(self):
        self.client.force_authenticate(self.seller)
        return self.client.get('/api/settlements/').data['stages']

    def save_account(self):
        self.client.force_authenticate(self.seller)
        self.client.put('/api/settlements/account/', {
            'bank': '농협은행', 'holder': '김농부', 'number': '302-1234-5678-91'}, format='json')

    def pay_out(self, amount):
        self.client.force_authenticate(self.admin)
        return self.client.post('/api/settlements/', {'seller': self.seller.pk, 'amount': amount}, format='json')
