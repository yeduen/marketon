import re

from rest_framework import serializers

from .models import PayoutAccount, Settlement, mask


class AccountSerializer(serializers.ModelSerializer):
    """내 계좌. 저장한 번호는 끝 네 자리만 보여줌"""
    number = serializers.CharField(max_length=30)

    class Meta:
        model = PayoutAccount
        fields = ['bank', 'holder', 'number', 'updated_at']

    def validate_number(self, value):
        number = re.sub(r'[\s-]', '', value)
        if not re.fullmatch(r'[0-9]{8,16}', number):
            raise serializers.ValidationError('계좌번호를 숫자 8~16자리로 입력해주세요.')
        return number

    def to_representation(self, account):
        return {**super().to_representation(account), 'number': mask(account.number[-4:])}


class FullAccountSerializer(serializers.ModelSerializer):
    """관리자가 돈을 보낼 때 보는 계좌"""
    number = serializers.CharField(read_only=True)

    class Meta:
        model = PayoutAccount
        fields = ['bank', 'holder', 'number', 'updated_at']
        read_only_fields = fields


class SettlementSerializer(serializers.ModelSerializer):
    username = serializers.CharField(source='seller.username', default=None, read_only=True)
    number = serializers.SerializerMethodField()

    class Meta:
        model = Settlement
        fields = ['id', 'username', 'order_count', 'items_total', 'shipping_total', 'commission', 'amount',
                  'bank', 'holder', 'number', 'created_at']
        read_only_fields = fields

    def get_number(self, obj):
        return mask(obj.number_last4)


class PayOutSerializer(serializers.Serializer):
    seller = serializers.IntegerField()
    amount = serializers.IntegerField()


class HoldSerializer(serializers.Serializer):
    order = serializers.IntegerField()
    held = serializers.BooleanField()
