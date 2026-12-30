import re

from rest_framework import serializers

from apps.refunds.models import RefundRequest
from apps.refunds.serializers import RefundRequestSerializer
from apps.users.consent import SharingSerializer
from apps.users.phone import PhoneSerializer

from .models import Order, OrderItem


class OrderItemSerializer(serializers.ModelSerializer):
    can_review = serializers.SerializerMethodField()

    class Meta:
        model = OrderItem
        fields = ['id', 'product', 'name', 'price', 'quantity', 'can_review']
        read_only_fields = fields

    def get_can_review(self, obj):
        return obj.can_be_reviewed_by(self.context['request'].user)


class OrderSerializer(serializers.ModelSerializer):
    items = OrderItemSerializer(many=True, read_only=True)
    status_label = serializers.SerializerMethodField()
    courier_label = serializers.CharField(source='get_courier_display', read_only=True)
    seller = serializers.CharField(source='seller.shop_label', default=None, read_only=True)
    can_cancel = serializers.SerializerMethodField()
    next_status = serializers.SerializerMethodField()
    payment_method = serializers.CharField(source='payment.method', default='', read_only=True)
    receipt_url = serializers.SerializerMethodField()
    refund_status = serializers.CharField(read_only=True)
    refund_request = RefundRequestSerializer(read_only=True, default=None)
    can_request_refund = serializers.SerializerMethodField()

    class Meta:
        model = Order
        fields = ['id', 'order_number', 'status', 'status_label', 'seller', 'items', 'shipping_fee', 'total_price',
                  'recipient', 'phone', 'postal_code', 'address', 'address_detail', 'memo',
                  'courier', 'courier_label', 'tracking_number',
                  'payment_method', 'receipt_url', 'refund_status', 'refund_amount',
                  'refund_request', 'can_request_refund',
                  'created_at', 'can_cancel', 'next_status']
        read_only_fields = fields

    def get_status_label(self, obj):
        """받은 뒤에 전액 환불한 주문은 취소와 구분해서 보여줌"""
        request = getattr(obj, 'refund_request', None)
        if obj.status == Order.Status.CANCELLED and request and request.status == RefundRequest.Status.APPROVED:
            return '환불됨'
        return obj.get_status_display()

    def get_can_request_refund(self, obj):
        return obj.can_request_refund_by(self.context['request'].user)

    def get_receipt_url(self, obj):
        """영수증에는 함께 결제한 다른 판매자의 금액도 있으므로 산 사람에게만 보여줌"""
        if obj.payment is None or obj.buyer_id != self.context['request'].user.id:
            return ''
        return obj.payment.receipt_url

    def get_can_cancel(self, obj):
        return obj.can_be_cancelled_by(self.context['request'].user)

    def get_next_status(self, obj):
        """판매자와 관리자가 넘길 수 있는 다음 단계. 없으면 null"""
        following = Order.NEXT_STATUS.get(obj.status)
        if following is None or not obj.is_handled_by(self.context['request'].user):
            return None
        return {'value': following.value, 'label': following.label}


class OrderCreateSerializer(SharingSerializer, PhoneSerializer):
    recipient = serializers.CharField(max_length=50)
    postal_code = serializers.RegexField(
        r'^[0-9]{5}\Z', error_messages={'invalid': '우편번호는 숫자 5자리입니다.'})
    address = serializers.CharField(max_length=200)
    address_detail = serializers.CharField(max_length=100, allow_blank=True, default='')
    memo = serializers.CharField(max_length=100, allow_blank=True, default='')
    # 화면에서 본 금액. 그 사이 가격, 배송비, 장바구니가 바뀌었으면 주문하지 않음
    expected_total = serializers.DecimalField(max_digits=14, decimal_places=2)


class TrackingSerializer(serializers.Serializer):
    """보낼 때 적는 택배사와 송장번호. 직접 배송이면 송장번호가 없음"""
    courier = serializers.ChoiceField(
        choices=Order.Courier.choices,
        error_messages={'required': '택배사를 골라주세요.', 'invalid_choice': '택배사를 골라주세요.'})
    tracking_number = serializers.CharField(max_length=30, allow_blank=True, default='')

    def validate(self, attrs):
        if attrs['courier'] == Order.Courier.DIRECT:
            attrs['tracking_number'] = ''
            return attrs
        attrs['tracking_number'] = re.sub(r'[\s-]', '', attrs['tracking_number'])
        if not re.fullmatch(r'[0-9]{9,14}', attrs['tracking_number']):
            raise serializers.ValidationError({'tracking_number': '송장번호를 숫자 9~14자리로 입력해주세요.'})
        return attrs


class OrderStatusSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=Order.Status.choices)
