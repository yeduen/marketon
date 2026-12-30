"""환불 신청과 후기의 사진을 다시 그려서 저장함. 사진에 숨어 있는 찍은 위치와 기기 정보가 없어지고 크기도 줄어듦"""
from io import BytesIO
from uuid import uuid4

from django.core.files.base import ContentFile
from PIL import Image, ImageOps
from rest_framework import serializers

MAX_SIDE = 1600
MAX_PHOTOS = 3
MAX_PHOTO_BYTES = 10 * 1024 * 1024


def redraw(upload):
    """열 수 없는 사진이면 ValueError"""
    try:
        upload.seek(0)
        with Image.open(upload, formats=('JPEG', 'PNG', 'WEBP')) as source:
            image = ImageOps.exif_transpose(source).convert('RGB')
    except (OSError, SyntaxError, ValueError, Image.DecompressionBombError) as error:
        raise ValueError from error
    image.thumbnail((MAX_SIDE, MAX_SIDE))
    data = BytesIO()
    # 새 그림에 옮겨 그려서 원래 사진의 부가 정보가 따라가지 않게 함
    clean = Image.new('RGB', image.size)
    clean.paste(image)
    clean.save(data, 'JPEG', quality=85)
    return ContentFile(data.getvalue(), name=f'{uuid4().hex}.jpg')


def clean_photos(uploads):
    if len(uploads) > MAX_PHOTOS:
        raise serializers.ValidationError(f'사진은 {MAX_PHOTOS}장까지 올릴 수 있습니다.')
    if any(upload.size > MAX_PHOTO_BYTES for upload in uploads):
        raise serializers.ValidationError('사진 한 장은 10MB까지 올릴 수 있습니다.')
    try:
        return [redraw(upload) for upload in uploads]
    except ValueError:
        raise serializers.ValidationError('열 수 없는 사진입니다. JPG나 PNG 사진을 올려주세요.')
