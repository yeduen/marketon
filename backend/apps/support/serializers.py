from rest_framework import serializers

from apps.orders.models import Order

from .models import Inquiry


class InquirySerializer(serializers.ModelSerializer):
    """회원이 남기고 보는 문의"""
    kind_label = serializers.CharField(source='get_kind_display', read_only=True)
    body = serializers.CharField(max_length=2000)
    # 주문번호
    order = serializers.SlugRelatedField(
        slug_field='order_number', queryset=Order.objects.none(), required=False, allow_null=True,
        error_messages={'does_not_exist': '내 주문이 아닙니다. 주문을 다시 골라주세요.'})

    class Meta:
        model = Inquiry
        fields = ['id', 'kind', 'kind_label', 'order', 'body', 'answer', 'answered_at', 'created_at']
        read_only_fields = ['answer', 'answered_at']

    def get_fields(self):
        fields = super().get_fields()
        fields['order'].queryset = Order.objects.visible_to(self.context['request'].user)
        return fields


class AdminInquirySerializer(InquirySerializer):
    member = serializers.CharField(source='user.username', default=None, read_only=True)

    class Meta(InquirySerializer.Meta):
        fields = InquirySerializer.Meta.fields + ['member']


class AnswerSerializer(serializers.Serializer):
    answer = serializers.CharField(max_length=2000)
