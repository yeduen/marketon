from rest_framework import serializers

from .models import Notification


class NotificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Notification
        fields = ['id', 'kind', 'title', 'body', 'link', 'is_read', 'created_at']


class ReadSerializer(serializers.Serializer):
    """id가 없으면 모두 읽음"""
    id = serializers.IntegerField(required=False, min_value=1, max_value=2 ** 63 - 1)
