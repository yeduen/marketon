from datetime import timedelta

from django.conf import settings
from django.shortcuts import get_object_or_404
from django.utils import timezone, translation
from django.utils.crypto import salted_hmac
from rest_framework import status
from rest_framework.exceptions import APIException, ValidationError
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from rest_framework.views import APIView

from apps.orders.serializers import OrderCreateSerializer, OrderSerializer
from apps.orders.services import check_cart
from apps.users.consent import record
from apps.users.models import Consent

from . import toss
from .models import Payment
from .serializers import ConfirmSerializer
from .services import confirm_payment

MIN_AMOUNT = 100
# 결제창은 30분이면 만료되므로 그보다 오래된 것은 결제하다 그만둔 것임
ABANDONED_AFTER = timedelta(hours=1)


class PaymentsUnavailable(APIException):
    status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    default_detail = '지금은 결제할 수 없습니다. 결제 설정을 마친 뒤 이용할 수 있습니다.'


class PaymentView(APIView):
    """결제창을 띄우기 전에 금액과 받는 곳을 적어 둠. 주문은 결제한 뒤에 만들어짐"""
    permission_classes = [IsAuthenticated]

    def post(self, request):
        if not toss.is_configured():
            raise PaymentsUnavailable
        serializer = OrderCreateSerializer(data=request.data)
        with translation.override('ko'):
            serializer.is_valid(raise_exception=True)
        shipping = dict(serializer.validated_data)
        del shipping['agree_sharing'], shipping['legal_version']
        amount = shipping.pop('expected_total')
        items = check_cart(request.user, amount)
        if amount < MIN_AMOUNT or amount != int(amount):
            raise ValidationError({'detail': f'{MIN_AMOUNT}원보다 적거나 1원 미만이 있는 금액은 결제할 수 없습니다.'})

        request.user.payments.filter(
            status=Payment.Status.READY, created_at__lt=timezone.now() - ABANDONED_AFTER).delete()
        record(request.user, Consent.Kind.SHARING)
        payment = Payment.objects.create(buyer=request.user, amount=int(amount), shipping=shipping)
        name = items[0].product.name[:80]
        return Response({
            'order_id': payment.order_id,
            'amount': payment.amount,
            'order_name': f'{name} 외 {len(items) - 1}건' if len(items) > 1 else name,
            'client_key': settings.TOSS_CLIENT_KEY,
            # 회원을 구분하는 값. 회원번호를 그대로 보내지 않음
            'customer_key': salted_hmac('payments.customer', str(request.user.pk)).hexdigest(),
        }, status=status.HTTP_201_CREATED)


class ConfirmView(APIView):
    """카드 인증을 마치고 돌아온 결제를 승인하고 주문을 돌려줌"""
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = ConfirmSerializer(data=request.data)
        wrong = ValidationError({'detail': '결제 정보가 올바르지 않습니다. 다시 결제해주세요.'})
        if not serializer.is_valid():
            raise wrong
        data = serializer.validated_data
        payment = get_object_or_404(Payment, order_id=data['order_id'], buyer=request.user)
        if data['amount'] != payment.amount:
            raise wrong
        confirm_payment(payment, data['payment_key'])
        orders = payment.orders.select_related('seller', 'payment').prefetch_related('items').order_by('id')
        return Response(OrderSerializer(orders, many=True, context={'request': request}).data)
