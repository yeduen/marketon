from django.db import transaction
from rest_framework import serializers

from apps.products.detail import DetailField, save_blocks

from .models import Story, StoryBlock

EXCERPT_LENGTH = 120


class StorySerializer(serializers.ModelSerializer):
    """목록에 나오는 이야기. 첫 사진이 표지이고 첫 글이 미리 보기"""
    title = serializers.CharField(max_length=60, error_messages={
        'required': '제목을 적어주세요.', 'blank': '제목을 적어주세요.', 'max_length': '제목은 60자까지 쓸 수 있습니다.'})
    seller = serializers.ReadOnlyField(source='seller.shop')
    cover = serializers.SerializerMethodField()
    excerpt = serializers.SerializerMethodField()
    can_edit = serializers.SerializerMethodField()
    can_delete = serializers.SerializerMethodField()

    class Meta:
        model = Story
        fields = ['id', 'title', 'seller', 'cover', 'excerpt', 'can_edit', 'can_delete', 'created_at']

    def get_cover(self, story):
        image = next((block.image for block in story.body.all() if block.image), None)
        return self.context['request'].build_absolute_uri(image.url) if image else None

    def get_excerpt(self, story):
        text = ' '.join(next((block.text for block in story.body.all() if block.text), '').split())
        return text if len(text) <= EXCERPT_LENGTH else text[:EXCERPT_LENGTH].rstrip() + '…'

    def get_can_edit(self, story):
        return story.seller_id == self.context['request'].user.id

    def get_can_delete(self, story):
        return self.get_can_edit(story) or self.context['request'].user.is_staff


class StoryDetailSerializer(StorySerializer):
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

    @transaction.atomic
    def create(self, validated_data):
        blocks = validated_data.pop('body')
        story = Story.objects.create(seller=self.context['request'].user, **validated_data)
        save_blocks(story.body, blocks)
        return story

    @transaction.atomic
    def update(self, story, validated_data):
        blocks = validated_data.pop('body', None)
        story = super().update(story, validated_data)
        if blocks is not None:
            save_blocks(story.body, blocks)
        return story
