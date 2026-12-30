import tempfile
from datetime import date, datetime
from io import BytesIO
from pathlib import Path
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.contrib.auth.hashers import make_password
from django.core.cache import cache
from django.core.files.uploadedfile import SimpleUploadedFile
from django.forms.models import model_to_dict
from django.test import override_settings
from django.utils import timezone
from PIL import Image

from apps.carts.models import CartItem
from apps.notifications.models import Notification
from apps.orders.models import Order
from apps.payments.models import Payment
from apps.payments.tests import PaymentTestCase
from apps.products.models import Product
from apps.questions.models import Question
from apps.refunds.models import RefundRequest
from apps.settlements.models import PayoutAccount, Settlement
from apps.settlements.rules import SEOUL
from apps.reviews.models import Review, ReviewPhoto
from apps.stories.models import Story, StoryBlock
from apps.support.models import Inquiry
from apps.upload.models import UploadedFile
from apps.wishes.models import Wish

from .consent import LEGAL_VERSION, REQUIRED, record
from .models import PhoneVerification
from .phone import make_phone_token

URL = '/api/auth/withdrawal/'
CODE_URL = '/api/auth/withdrawal/code/'
PASSWORD = 'test-pass-123'


class WithdrawalTestCase(PaymentTestCase):
    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        # 비밀번호를 암호화하는 데 오래 걸려서 한 번만 함
        cls.hashed = make_password(PASSWORD)

    def setUp(self):
        super().setUp()
        cache.clear()
        media = tempfile.TemporaryDirectory()
        self.addCleanup(media.cleanup)
        self.enterContext(override_settings(MEDIA_ROOT=media.name))
        # 2027-01-07 목요일. 월요일에 배송 완료된 주문은 정산할 수 있음
        self.enterContext(patch('apps.settlements.rules.today', return_value=date(2027, 1, 7)))
        for number, user in enumerate((self.buyer, self.seller, self.admin)):
            user.password = self.hashed
            user.phone_number = f'0101111000{number}'
            user.save()

    def sell(self, status='delivered', **changes):
        """buyer가 seller의 감자 한 개를 결제한 주문"""
        self.client.force_authenticate(self.buyer)
        self.put(self.potato, 1)
        order = Order.objects.get(pk=self.order(4000).data[0]['id'])
        if status == 'delivered':
            changes = {'delivered_at': datetime(2027, 1, 4, 12, tzinfo=SEOUL), **changes}
        Order.objects.filter(pk=order.pk).update(status=status, **changes)
        order.refresh_from_db()
        return order

    def settle(self, order):
        paid = Settlement.objects.create(
            seller=order.seller, order_count=1, items_total=4000, shipping_total=0, commission=400, amount=3600,
            bank='농협', holder='김판매', number_last4='6789')
        Order.objects.filter(pk=order.pk).update(settlement=paid)
        return paid

    def look(self, user):
        self.client.force_authenticate(user)
        return self.client.get(URL)

    def withdraw(self, user, **data):
        self.client.force_authenticate(user)
        with self.captureOnCommitCallbacks(execute=True):
            return self.client.post(URL, data or {'password': PASSWORD}, format='json')

    def assert_still_member(self, user):
        before = user.username
        user.refresh_from_db()
        self.assertEqual((user.username, user.is_active, user.withdrawn_at), (before, True, None))


class ConfirmTests(WithdrawalTestCase):
    """본인 확인"""
    def make_social(self, **changes):
        return get_user_model().objects.create_user('kakao_1', 'k@example.com', **{
            'kakao_id': '77', 'phone_number': '01099998888', **changes})

    def ask_code(self, user):
        self.client.force_authenticate(user)
        with override_settings(DEBUG=True), patch('apps.users.sms.console_sender') as sent:
            response = self.client.post(CODE_URL)
        return response, sent

    def test_must_be_logged_in(self):
        for response in (self.look(None), self.withdraw(None), self.client.post(CODE_URL)):
            self.assertEqual(response.status_code, 401)

    def test_wrong_or_missing_password(self):
        for data in ({'password': 'wrong'}, {'password': ''}, {'code': '123456'}):
            with self.subTest(data=data):
                response = self.withdraw(self.buyer, **data)
                self.assertEqual((response.status_code, list(response.data)), (400, ['password']))
        self.assert_still_member(self.buyer)

    def test_admins_cannot_leave(self):
        boss = get_user_model().objects.create_superuser('root', 'root@example.com', PASSWORD, is_staff=True)
        for user in (self.admin, boss):
            self.assertEqual((self.look(user).status_code, self.withdraw(user).status_code), (403, 403))
            self.assert_still_member(user)

    def test_page_tells_how_to_confirm(self):
        self.assertEqual(self.look(self.buyer).data, {'method': 'password', 'phone': '', 'blockers': []})
        self.assertEqual(
            self.look(self.make_social()).data, {'method': 'phone', 'phone': '010-****-8888', 'blockers': []})

    def test_members_without_a_password_use_a_code_sent_to_their_own_phone(self):
        member = self.make_social()
        response, sent = self.ask_code(member)
        self.assertEqual(response.status_code, 200)
        phone, text = sent.call_args.args
        code = response.data['dev_code']
        self.assertEqual(phone, '01099998888')
        self.assertIn('탈퇴', text)
        self.assertIn(code, text)

        for wrong in ({'code': '000000' if code != '000000' else '111111'}, {'code': ''}, {'password': PASSWORD}):
            response = self.withdraw(member, **wrong)
            self.assertEqual((response.status_code, list(response.data)), (400, ['code']))
        self.assert_still_member(member)

        self.assertEqual(self.withdraw(member, code=code).status_code, 204)
        member.refresh_from_db()
        self.assertIsNotNone(member.withdrawn_at)

    def test_code_does_not_replace_a_password(self):
        response, sent = self.ask_code(self.buyer)
        self.assertEqual(response.status_code, 400)
        sent.assert_not_called()

    def test_without_password_and_phone_only_customer_service_can_help(self):
        member = self.make_social(phone_number=None)
        self.assertIsNone(self.look(member).data['method'])
        self.assertEqual((self.ask_code(member)[0].status_code, self.withdraw(member, code='1').status_code), (400, 400))
        self.assert_still_member(member)


class BlockTests(WithdrawalTestCase):
    """끝나지 않은 거래"""
    def assert_blocked(self, user, link):
        blockers = self.look(user).data['blockers']
        self.assertEqual([blocker['link'] for blocker in blockers], [link], blockers)
        response = self.withdraw(user)
        self.assertEqual((response.status_code, response.data['detail']), (400, blockers[0]['message']))
        self.assert_still_member(user)

    def assert_free(self, user):
        self.assertEqual(self.look(user).data['blockers'], [])
        self.assertEqual(self.withdraw(user).status_code, 204)

    def test_orders_on_the_way_block_both_sides(self):
        order = self.sell()
        for status in ('received', 'preparing', 'shipped'):
            with self.subTest(status=status):
                Order.objects.filter(pk=order.pk).update(status=status)
                self.assert_blocked(self.buyer, '/my/orders')
                self.assertIn('/seller/orders', [item['link'] for item in self.look(self.seller).data['blockers']])

    def test_orders_from_before_payments_also_block(self):
        self.sell('received', payment=None)
        self.assert_blocked(self.buyer, '/my/orders')
        self.assert_blocked(self.seller, '/seller/orders')

    def test_delivered_order_lets_the_buyer_go_but_not_the_unpaid_seller(self):
        order = self.sell()
        self.assert_blocked(self.seller, '/seller/settlement')
        self.assert_free(self.buyer)
        self.settle(order)
        self.assert_free(self.seller)

    def test_open_refund_request_blocks_both_sides(self):
        order = self.sell(refund_open=True)
        RefundRequest.objects.create(order=order, reason='damaged', detail='상했습니다.')
        self.assert_blocked(self.buyer, '/my/orders')
        self.assertIn('/seller/orders', [item['link'] for item in self.look(self.seller).data['blockers']])

    def test_money_not_yet_returned_blocks_until_toss_answers(self):
        order = self.sell('cancelled', refund_amount=4000)
        self.toss.troubles = ['timeout'] * 2
        for user, link in ((self.buyer, '/my/orders'), (self.seller, '/seller/orders')):
            self.assertEqual([item['link'] for item in self.look(user).data['blockers']], [link])
            self.assertEqual(self.withdraw(user).status_code, 400)
            self.assert_still_member(user)
        # 화면을 다시 열면 환불을 다시 요청하고, 끝났으면 막지 않음
        self.assert_free(self.buyer)
        order.refresh_from_db()
        self.assertIsNotNone(order.refunded_at)
        self.assert_free(self.seller)

    def test_payment_with_an_unknown_result_blocks_both_sides(self):
        self.client.force_authenticate(self.buyer)
        self.put(self.potato, 1)
        self.toss.troubles = ['timeout'] * 4
        self.order(4000)
        self.assertEqual(Payment.objects.get().status, 'confirming')
        self.assert_blocked(self.buyer, '/my/orders')
        self.assert_blocked(self.seller, '/seller/orders')

    def test_other_peoples_orders_do_not_matter(self):
        self.sell('received')
        for user in (self.other, self.seller2):
            user.password = self.hashed
            user.save()
            self.assert_free(user)


class EraseTests(WithdrawalTestCase):
    """지우는 것과 남기는 것"""
    def test_nothing_personal_stays_on_the_member(self):
        private = {
            'username': 'secret_id', 'email': 'secret@example.com', 'first_name': 'secret 이름', 'last_name': 'secret 성',
            'phone_number': '01055556666', 'postal_code': '58217', 'address': 'secret 주소', 'address_detail': 'secret 동',
            'google_id': 'secret-google', 'kakao_id': 'secret-kakao', 'birth_date': date(1990, 1, 2),
            'shop_name': 'secret 농장', 'shop_region': 'secret 지역', 'shop_intro': 'secret 소개',
        }
        for name, value in private.items():
            setattr(self.seller, name, value)
        self.seller.profile_image = self.picture()
        self.seller.last_login = timezone.now()
        self.seller.save()
        photo = Path(self.seller.profile_image.path)
        password = self.seller.password

        self.assertEqual(self.withdraw(self.seller).status_code, 204)

        self.seller.refresh_from_db()
        left = str(model_to_dict(self.seller))
        for value in (*private.values(), password):
            self.assertNotIn(str(value), left)
        self.assertNotIn('secret', left)
        self.assertNotIn('1990', left)
        self.assertFalse(self.seller.profile_image)
        self.assertFalse(photo.exists())
        self.assertFalse(self.seller.has_usable_password())
        self.assertEqual((self.seller.is_active, self.seller.is_seller, self.seller.seller_requested), (False, False, False))
        self.assertIsNotNone(self.seller.withdrawn_at)

    def picture(self):
        data = BytesIO()
        Image.new('RGB', (2, 2)).save(data, 'PNG')
        return SimpleUploadedFile('farm.png', data.getvalue(), 'image/png')

    def test_private_rows_go(self):
        self.client.force_authenticate(self.buyer)
        self.put(self.potato, 1)
        self.prepare(4000)
        Payment.objects.create(buyer=self.buyer, amount=1, status='failed')
        Notification.objects.create(user=self.buyer, kind='shipped', title='-', link='/my')
        Notification.objects.create(user=self.admin, kind='member', title='판매자 신청', body='buyer', link='/admin')
        PhoneVerification.objects.create(phone=self.buyer.phone_number, code_hash='-')
        account = PayoutAccount(seller=self.buyer, bank='농협', holder='김구매')
        account.number = '3021234567890'
        account.save()
        upload = UploadedFile.objects.create(
            uploaded_by=self.buyer, file=self.picture(), original_name='a', file_size=1, file_type='image/png')
        file = Path(upload.file.path)
        self.assertTrue(file.exists())

        self.assertEqual(self.withdraw(self.buyer).status_code, 204)

        for model in (CartItem, Payment, Notification, PhoneVerification, PayoutAccount, UploadedFile):
            self.assertFalse(model.objects.exists(), model.__name__)
        self.assertFalse(file.exists())

    def test_deal_records_stay_and_still_belong_together(self):
        order = self.sell()
        request = RefundRequest.objects.create(order=order, reason='damaged', detail='상했습니다.', status='rejected')
        paid = self.settle(order)
        record(self.buyer, *REQUIRED)
        inquiry = Inquiry.objects.create(user=self.buyer, kind='refund', body='상했습니다.')

        for user in (self.buyer, self.seller):
            self.assertEqual(self.withdraw(user).status_code, 204)

        order.refresh_from_db()
        self.assertEqual((order.buyer, order.seller, order.payment.buyer), (self.buyer, self.seller, self.buyer))
        self.assertEqual((order.recipient, order.address, order.items.get().name), ('김구매', '전남 나주시 시청길 22', '감자'))
        self.assertEqual((order.payment.status, order.refund_request), ('done', request))
        paid.refresh_from_db()
        self.assertEqual((paid.seller, paid.holder), (self.seller, '김판매'))
        self.assertEqual(self.buyer.consents.filter(kind__in=REQUIRED).count(), 3)
        inquiry.refresh_from_db()
        self.assertEqual((inquiry.user, inquiry.body), (self.buyer, '상했습니다.'))

    def test_product_questions_and_wishes_are_erased(self):
        Wish.objects.create(user=self.buyer, product=self.potato)
        Question.objects.create(user=self.buyer, product=self.potato, body='언제 오나요?')
        self.assertEqual(self.withdraw(self.buyer).status_code, 204)
        self.assertEqual((Question.objects.count(), Wish.objects.count()), (0, 0))

    def test_reviews_and_their_photos_are_erased(self):
        order = self.sell()
        review = Review.objects.create(
            user=self.buyer, product=self.potato, order_item=order.items.get(), rating=5, body='맛있어요')
        photo = Path(ReviewPhoto.objects.create(review=review, image=self.picture()).image.path)
        self.assertEqual(self.withdraw(self.buyer).status_code, 204)
        self.assertEqual((Review.objects.count(), photo.exists()), (0, False))

    def test_stories_and_their_photos_are_erased(self):
        story = Story.objects.create(seller=self.seller, title='배꽃')
        photo = Path(StoryBlock.objects.create(story=story, image=self.picture()).image.path)
        self.assertEqual(self.withdraw(self.seller).status_code, 204)
        self.assertEqual((Story.objects.count(), photo.exists()), (0, False))

    def test_blocked_withdrawal_changes_nothing(self):
        self.sell('received')
        self.put(self.potato, 1)
        self.assertEqual(self.withdraw(self.buyer).status_code, 400)
        self.assert_still_member(self.buyer)
        self.assertEqual(self.buyer.cart_items.count(), 1)


class AfterTests(WithdrawalTestCase):
    """탈퇴한 뒤"""
    def test_every_login_stops_at_once(self):
        self.client.force_authenticate(None)
        login = {'username': 'buyer', 'password': PASSWORD}
        tokens = self.client.post('/api/auth/login/', login).data
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {tokens['token']}")
        self.assertEqual(self.client.get('/api/auth/profile/').status_code, 200)

        self.assertEqual(self.client.post(URL, {'password': PASSWORD}).status_code, 204)

        self.assertEqual(self.client.get('/api/auth/profile/').status_code, 401)
        self.client.credentials()
        refreshed = self.client.post('/api/auth/token/refresh/', {'refresh_token': tokens['refresh_token']})
        self.assertEqual(refreshed.status_code, 401)
        self.assertEqual(self.client.post('/api/auth/login/', login).status_code, 400)

    def test_products_stop_selling(self):
        CartItem.objects.create(user=self.buyer, product=self.potato, quantity=1)
        self.withdraw(self.seller)

        self.assertEqual(self.client.get(f'/api/auth/sellers/{self.seller.pk}/').status_code, 404)
        self.client.force_authenticate(self.buyer)
        self.assertEqual([item['name'] for item in self.client.get('/api/products/').data['results']], ['포도'])
        self.assertEqual(self.prepare(4000).status_code, 400)
        # 관리자가 실수로 다시 팔지 못하게 함
        self.client.force_authenticate(self.admin)
        url = f'/api/products/{self.potato.pk}/'
        response = self.client.patch(url, {'is_active': True}, format='json')
        self.assertEqual((response.status_code, list(response.data)), (400, ['is_active']))
        self.assertEqual(self.client.patch(url, {'stock': 1}, format='json').status_code, 200)
        self.assertFalse(Product.objects.get(pk=self.potato.pk).is_active)

    def test_buyers_see_that_the_seller_left(self):
        self.settle(self.sell())
        self.withdraw(self.seller)
        self.client.force_authenticate(self.buyer)
        self.assertEqual(self.client.get('/api/orders/').data['results'][0]['seller'], '탈퇴한 판매자')

    def test_admin_no_longer_sees_or_changes_them(self):
        self.withdraw(self.seller)
        self.client.force_authenticate(self.admin)
        members = self.client.get('/api/auth/users/').data['results']
        self.assertNotIn(self.seller.pk, [member['id'] for member in members])
        self.assertEqual(
            self.client.patch(f'/api/auth/users/{self.seller.pk}/', {'is_seller': True}).status_code, 404)

    def test_can_join_again_as_a_new_member(self):
        phone = self.buyer.phone_number
        self.withdraw(self.buyer)
        self.client.force_authenticate(None)
        response = self.client.post('/api/auth/register/', {
            'member_type': 'buyer', 'username': 'buyer', 'email': 'buyer@example.com', 'password': 'dalkom-potato-7',
            'password_confirm': 'dalkom-potato-7', 'phone_token': make_phone_token(phone), 'postal_code': '58217',
            'address': '나주시', 'agree_age': True, 'agree_terms': True, 'agree_privacy': True,
            'legal_version': LEGAL_VERSION}, format='json')
        self.assertEqual(response.status_code, 201, response.data)
        self.assertNotEqual(response.data['user']['id'], self.buyer.pk)
