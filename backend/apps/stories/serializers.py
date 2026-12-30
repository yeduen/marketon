from rest_framework import serializers

from apps.products.detail import BodySummarySerializer, BodyWriteMixin, DetailField

from .models import Story, StoryBlock


class StorySerializer(BodySummarySerializer):
    """목록에 나오는 이야기"""
    seller = serializers.ReadOnlyField(source='seller.shop')
    can_edit = serializers.SerializerMethodField()
    can_delete = serializers.SerializerMethodField()

    class Meta:
        model = Story
        fields = ['id', 'title', 'seller', 'cover', 'excerpt', 'can_edit', 'can_delete', 'created_at']

    def get_can_edit(self, story):
        return story.seller_id == self.context['request'].user.id

    def get_can_delete(self, story):
        return self.get_can_edit(story) or self.context['request'].user.is_staff


class StoryDetailSerializer(BodyWriteMixin, StorySerializer):
    """이야기 하나를 읽고 쓸 때"""
    body = DetailField(model=StoryBlock, name='이야기', error_messages={'required': '이야기를 적어주세요.'})

    class Meta(StorySerializer.Meta):
        fields = StorySerializer.Meta.fields + ['body']

    def validate_body(self, blocks):
        if not any(block.text for block in blocks):
            raise serializers.ValidationError('이야기를 글로 한 칸 이상 적어주세요.')
        return blocks

    def validate(self, attrs):
        user = self.context['request'].user
        if not user.is_staff and not user.shop_name:
            raise serializers.ValidationError({'detail': ['상점 이름을 먼저 정해주세요.']})
        return attrs
