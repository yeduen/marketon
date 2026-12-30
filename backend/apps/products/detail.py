"""상품의 상세페이지, 농부스토리와 이벤트의 본문: 순서대로 쌓은 글과 사진"""
from django.db import transaction
from rest_framework import serializers

from .models import ProductDetailBlock

MAX_BLOCKS = 30
EXCERPT_LENGTH = 120
MAX_TEXT = 5000
MAX_PHOTO_SIZE = 10 * 1024 * 1024
PHOTO_FORMATS = ('JPEG', 'PNG', 'GIF', 'WEBP')


class DetailBlockSerializer(serializers.ModelSerializer):
    # 요청의 주소를 붙여 전체 주소로 내려줌. 글이면 null
    image_url = serializers.ImageField(source='image', read_only=True)

    class Meta:
        model = ProductDetailBlock
        fields = ['id', 'text', 'image_url']


def read_photo(file, name):
    if file is None:
        raise serializers.ValidationError(f'{name} 사진이 오지 않았습니다. 사진을 다시 골라주세요.')
    if file.size > MAX_PHOTO_SIZE:
        raise serializers.ValidationError(f'{file.name}: 사진은 {MAX_PHOTO_SIZE // 1024 // 1024}MB보다 작아야 합니다.')
    try:
        file = serializers.ImageField().run_validation(file)
    except serializers.ValidationError:
        file = None
    if file is None or file.image.format not in PHOTO_FORMATS:
        raise serializers.ValidationError(f'{name} 사진은 JPG, PNG, GIF, WEBP만 쓸 수 있습니다.')
    return file


class DetailField(serializers.JSONField):
    """
    [{text}, {file}, {id}, ...] 순서대로 보여줄 글, 새 사진, 이미 올린 사진.
    file은 함께 보낸 파일의 이름이고, 빠진 사진은 지워짐. 저장하지 않은 model 목록으로 바꿔 줌
    """
    def __init__(self, *, model=ProductDetailBlock, name='상세페이지', **kwargs):
        super().__init__(**kwargs)
        self.model, self.name = model, name

    def to_internal_value(self, data):
        items = super().to_internal_value(data)
        wrong = serializers.ValidationError(f'{self.name} 내용이 올바르지 않습니다.')
        if not isinstance(items, list):
            raise wrong
        if len(items) > MAX_BLOCKS:
            raise serializers.ValidationError(f'{self.name}에는 글과 사진을 {MAX_BLOCKS}개까지 넣을 수 있습니다.')

        owner = self.parent.instance
        photos = {block.id: block for block in getattr(owner, self.source).exclude(image='')} if owner else {}
        blocks = []
        for item in items:
            if not isinstance(item, dict) or len(item) != 1:
                raise wrong
            (kind, value), = item.items()
            if kind == 'text' and isinstance(value, str):
                if len(value) > MAX_TEXT:
                    raise serializers.ValidationError(f'글 하나는 {MAX_TEXT:,}자까지 쓸 수 있습니다.')
                if value.strip():
                    blocks.append(self.model(text=value.strip()))
            elif kind == 'file' and isinstance(value, str):
                blocks.append(self.model(image=read_photo(self.context['request'].FILES.get(value), self.name)))
            elif kind == 'id' and isinstance(value, int) and value in photos:
                blocks.append(photos.pop(value))
            else:
                raise wrong
        return blocks

    def to_representation(self, value):
        return DetailBlockSerializer(value.all(), many=True, context=self.context).data


def save_blocks(saved, blocks):
    """saved는 product.detail처럼 지금 저장된 칸들. blocks에 없는 칸은 지움"""
    saved.exclude(pk__in=[block.pk for block in blocks if block.pk]).delete()
    for order, block in enumerate(blocks):
        setattr(block, saved.field.name, saved.instance)
        block.order = order
        block.save()


class BodySummarySerializer(serializers.ModelSerializer):
    """제목과 body가 있는 글을 목록에 보여줌. 첫 사진이 표지이고 첫 글이 미리 보기"""
    title = serializers.CharField(max_length=60, error_messages={
        'required': '제목을 적어주세요.', 'blank': '제목을 적어주세요.', 'max_length': '제목은 60자까지 쓸 수 있습니다.'})
    cover = serializers.SerializerMethodField()
    excerpt = serializers.SerializerMethodField()

    def get_cover(self, post):
        image = next((block.image for block in post.body.all() if block.image), None)
        return self.context['request'].build_absolute_uri(image.url) if image else None

    def get_excerpt(self, post):
        text = ' '.join(next((block.text for block in post.body.all() if block.text), '').split())
        return text if len(text) <= EXCERPT_LENGTH else text[:EXCERPT_LENGTH].rstrip() + '…'


class BodyWriteMixin:
    """글을 저장할 때 body의 칸들도 함께 저장함"""
    @transaction.atomic
    def create(self, validated_data):
        blocks = validated_data.pop('body')
        post = super().create(validated_data)
        save_blocks(post.body, blocks)
        return post

    @transaction.atomic
    def update(self, post, validated_data):
        blocks = validated_data.pop('body', None)
        post = super().update(post, validated_data)
        if blocks is not None:
            save_blocks(post.body, blocks)
        return post
