from rest_framework import serializers

from .models import RefundRequest
from .photos import redraw

MAX_PHOTOS = 3
MAX_PHOTO_BYTES = 10 * 1024 * 1024


class RefundRequestSerializer(serializers.ModelSerializer):
    reason_label = serializers.CharField(source='get_reason_display', read_only=True)
    status_label = serializers.CharField(source='get_status_display', read_only=True)
    photos = serializers.PrimaryKeyRelatedField(many=True, read_only=True)
    can_approve = serializers.SerializerMethodField()
    can_reject = serializers.SerializerMethodField()

    class Meta:
        model = RefundRequest
        fields = ['reason', 'reason_label', 'detail', 'photos', 'status', 'status_label', 'opinion',
                  'decision_reason', 'created_at', 'decided_at', 'can_approve', 'can_reject']
        read_only_fields = fields

    def get_can_approve(self, obj):
        """판매자와 관리자. 반대 의견도 이때 남길 수 있음"""
        return obj.status == obj.Status.REQUESTED and obj.order.is_handled_by(self.context['request'].user)

    def get_can_reject(self, obj):
        return obj.status == obj.Status.REQUESTED and self.context['request'].user.is_staff


class RefundCreateSerializer(serializers.Serializer):
    reason = serializers.ChoiceField(choices=RefundRequest.Reason.choices, error_messages={
        'required': '이유를 골라주세요.', 'invalid_choice': '이유를 골라주세요.'})
    detail = serializers.CharField(max_length=1000)
    photos = serializers.ListField(child=serializers.FileField(), required=False, default=list)

    def validate_photos(self, uploads):
        if len(uploads) > MAX_PHOTOS:
            raise serializers.ValidationError(f'사진은 {MAX_PHOTOS}장까지 올릴 수 있습니다.')
        if any(upload.size > MAX_PHOTO_BYTES for upload in uploads):
            raise serializers.ValidationError('사진 한 장은 10MB까지 올릴 수 있습니다.')
        try:
            return [redraw(upload) for upload in uploads]
        except ValueError:
            raise serializers.ValidationError('열 수 없는 사진입니다. JPG나 PNG 사진을 올려주세요.')

    def validate(self, attrs):
        if not attrs['photos'] and attrs['reason'] != RefundRequest.Reason.MISSING:
            raise serializers.ValidationError({'photos': '상품 상태가 보이는 사진을 올려주세요.'})
        return attrs


class ApproveSerializer(serializers.Serializer):
    amount = serializers.IntegerField(min_value=1)


class RejectSerializer(serializers.Serializer):
    reason = serializers.CharField(max_length=1000)


class ObjectSerializer(serializers.Serializer):
    opinion = serializers.CharField(max_length=1000)
