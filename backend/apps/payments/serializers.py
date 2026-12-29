from rest_framework import serializers


class ConfirmSerializer(serializers.Serializer):
    """결제창이 돌아오는 주소에 붙여 준 값"""
    payment_key = serializers.RegexField(r'^[A-Za-z0-9_-]{1,200}\Z')
    order_id = serializers.CharField(max_length=64)
    amount = serializers.IntegerField()
