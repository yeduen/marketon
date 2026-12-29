"""토스페이먼츠 서버에 결제 승인, 조회, 취소를 요청함 (docs.tosspayments.com/reference)"""
import logging
from urllib.parse import quote

import requests
from django.conf import settings

logger = logging.getLogger(__name__)

API_URL = 'https://api.tosspayments.com/v1/payments/'


class NoAnswer(Exception):
    """처리됐는지 알 수 없음. 같은 멱등키로 다시 물어봐야 함"""


class Refused(Exception):
    """확실히 처리되지 않음"""
    def __init__(self, code, message=''):
        super().__init__(code)
        self.code = code
        self.message = message


def is_configured():
    return bool(settings.TOSS_CLIENT_KEY and settings.TOSS_SECRET_KEY)


def call(method, path, json=None, idempotency_key=None):
    headers = {'Idempotency-Key': idempotency_key} if idempotency_key else {}
    try:
        response = requests.request(
            method, API_URL + path, json=json, headers=headers, auth=(settings.TOSS_SECRET_KEY, ''), timeout=10)
        data = response.json()
    except (requests.RequestException, ValueError) as error:
        logger.error('토스페이먼츠에 연결하지 못함: %s', type(error).__name__)
        raise NoAnswer
    if response.status_code == 200:
        return data
    code = data.get('code', '')
    logger.warning('토스페이먼츠 응답 %s: %s', response.status_code, code)
    # 409는 같은 요청을 아직 처리하는 중이라는 뜻
    if response.status_code >= 500 or response.status_code in (409, 429):
        raise NoAnswer
    raise Refused(code, data.get('message', ''))


def confirm(payment, first_try):
    """
    승인하고 결제 정보를 돌려줌. 거절되면 Refused.
    거절 응답이라도 앞선 요청이 이미 승인됐을 수 있으므로, 실제 결제 상태를 조회한 뒤에만 실패로 봄
    """
    try:
        data = call('POST', 'confirm', {
            'paymentKey': payment.payment_key, 'orderId': payment.order_id, 'amount': payment.amount,
        }, f'confirm-{payment.order_id}')
    except Refused as refused:
        if first_try and refused.code in ('UNAUTHORIZED_KEY', 'INVALID_API_KEY'):
            raise
        try:
            data = call('GET', quote(payment.payment_key, safe=''))
        except Refused as error:
            if error.code in ('UNAUTHORIZED_KEY', 'INVALID_API_KEY', 'FORBIDDEN_REQUEST'):
                raise NoAnswer
            raise refused
        if not is_paid(payment, data):
            raise refused
    if not is_paid(payment, data):
        raise Refused('UNEXPECTED_PAYMENT')
    return data


def is_paid(payment, data):
    # 다른 결제의 키를 보냈을 수 있으므로 결제 번호와 금액도 맞춰 봄
    return (data.get('status') in ('DONE', 'PARTIAL_CANCELED')
            and data.get('orderId') == payment.order_id and data.get('totalAmount') == payment.amount)


def cancel(payment, amount, idempotency_key):
    """amount만큼 돌려줌. 이미 모두 돌려준 결제면 그대로 끝냄"""
    try:
        call('POST', f"{quote(payment.payment_key, safe='')}/cancel",
             {'cancelReason': '주문 취소', 'cancelAmount': amount}, idempotency_key)
    except Refused as refused:
        if refused.code not in ('ALREADY_CANCELED_PAYMENT', 'ALREADY_REFUND_PAYMENT'):
            raise
