from rest_framework import serializers

from apps.orders.models import OrderItem
from apps.refunds.photos import clean_photos

from .models import Review, writable_items


class ReviewSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source='order_item.name')
    writer = serializers.SerializerMethodField()
    photos = serializers.SerializerMethodField()
    can_edit = serializers.SerializerMethodField()
    can_delete = serializers.SerializerMethodField()
    can_reply = serializers.SerializerMethodField()

    class Meta:
        model = Review
        fields = ['id', 'product', 'product_name', 'writer', 'rating', 'body', 'photos', 'reply', 'replied_at',
                  'created_at', 'can_edit', 'can_delete', 'can_reply']
        read_only_fields = fields

    def get_writer(self, obj):
        """로그인할 때 쓰는 아이디라 앞의 두 글자만 보여줌"""
        return obj.user.username[:2] + '***'

    def get_photos(self, obj):
        return [self.context['request'].build_absolute_uri(photo.image.url) for photo in obj.photos.all()]

    def get_can_edit(self, obj):
        return obj.user_id == self.context['request'].user.id

    def get_can_delete(self, obj):
        return self.context['request'].user.is_staff or self.get_can_edit(obj)

    def get_can_reply(self, obj):
        return obj.product.created_by_id == self.context['request'].user.id


class ReviewEditSerializer(serializers.Serializer):
    rating = serializers.IntegerField(min_value=1, max_value=5, error_messages={
        name: '별점을 골라주세요.' for name in ('required', 'invalid', 'min_value', 'max_value')})
    body = serializers.CharField(max_length=1000)


class ReviewCreateSerializer(ReviewEditSerializer):
    order_item = serializers.PrimaryKeyRelatedField(queryset=OrderItem.objects.none(), error_messages={
        'does_not_exist': '배송받은 내 상품에만, 한 번씩 쓸 수 있습니다.'})
    photos = serializers.ListField(child=serializers.FileField(), required=False, default=list)

    def get_fields(self):
        fields = super().get_fields()
        fields['order_item'].queryset = writable_items(self.context['request'].user)
        return fields

    def validate_photos(self, uploads):
        return clean_photos(uploads)


class ReplySerializer(serializers.Serializer):
    reply = serializers.CharField(max_length=1000)


class WritableItemSerializer(serializers.ModelSerializer):
    ordered_at = serializers.DateTimeField(source='order.created_at')

    class Meta:
        model = OrderItem
        fields = ['id', 'product', 'name', 'quantity', 'ordered_at']
        read_only_fields = fields
