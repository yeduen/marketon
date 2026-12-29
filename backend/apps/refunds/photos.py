"""환불 신청 사진을 다시 그려서 저장함. 사진에 숨어 있는 찍은 위치와 기기 정보가 없어지고 크기도 줄어듦"""
from io import BytesIO
from uuid import uuid4

from django.core.files.base import ContentFile
from PIL import Image, ImageOps

MAX_SIDE = 1600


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
