"""상품의 상세페이지: 판매자가 순서대로 쌓은 글과 사진"""
from rest_framework import serializers

from .models import ProductDetailBlock

MAX_BLOCKS = 30
MAX_TEXT = 5000
MAX_PHOTO_SIZE = 10 * 1024 * 1024
PHOTO_FORMATS = ('JPEG', 'PNG', 'GIF', 'WEBP')


class DetailBlockSerializer(serializers.ModelSerializer):
    # 요청의 주소를 붙여 전체 주소로 내려줌. 글이면 null
    image_url = serializers.ImageField(source='image', read_only=True)

    class Meta:
        model = ProductDetailBlock
        fields = ['id', 'text', 'image_url']


def read_photo(file):
    if file is None:
        raise serializers.ValidationError('상세페이지 사진이 오지 않았습니다. 사진을 다시 골라주세요.')
    if file.size > MAX_PHOTO_SIZE:
        raise serializers.ValidationError(f'{file.name}: 사진은 {MAX_PHOTO_SIZE // 1024 // 1024}MB보다 작아야 합니다.')
    try:
        file = serializers.ImageField().run_validation(file)
    except serializers.ValidationError:
        file = None
    if file is None or file.image.format not in PHOTO_FORMATS:
        raise serializers.ValidationError('상세페이지 사진은 JPG, PNG, GIF, WEBP만 쓸 수 있습니다.')
    return file


class DetailField(serializers.JSONField):
    """
    [{text}, {file}, {id}, ...] 순서대로 보여줄 글, 새 사진, 이미 올린 사진.
    file은 함께 보낸 파일의 이름이고, 빠진 사진은 지워짐. 저장하지 않은 ProductDetailBlock 목록으로 바꿔 줌
    """
    def to_internal_value(self, data):
        items = super().to_internal_value(data)
        wrong = serializers.ValidationError('상세페이지 내용이 올바르지 않습니다.')
        if not isinstance(items, list):
            raise wrong
        if len(items) > MAX_BLOCKS:
            raise serializers.ValidationError(f'상세페이지에는 글과 사진을 {MAX_BLOCKS}개까지 넣을 수 있습니다.')

        product = self.parent.instance
        photos = {block.id: block for block in product.detail.exclude(image='')} if product else {}
        blocks = []
        for item in items:
            if not isinstance(item, dict) or len(item) != 1:
                raise wrong
            (kind, value), = item.items()
            if kind == 'text' and isinstance(value, str):
                if len(value) > MAX_TEXT:
                    raise serializers.ValidationError(f'글 하나는 {MAX_TEXT:,}자까지 쓸 수 있습니다.')
                if value.strip():
                    blocks.append(ProductDetailBlock(text=value.strip()))
            elif kind == 'file' and isinstance(value, str):
                blocks.append(ProductDetailBlock(image=read_photo(self.context['request'].FILES.get(value))))
            elif kind == 'id' and isinstance(value, int) and value in photos:
                blocks.append(photos.pop(value))
            else:
                raise wrong
        return blocks

    def to_representation(self, value):
        return DetailBlockSerializer(value.all(), many=True, context=self.context).data


def save_detail(product, blocks):
    product.detail.exclude(pk__in=[block.pk for block in blocks if block.pk]).delete()
    for order, block in enumerate(blocks):
        block.product, block.order = product, order
        block.save()
