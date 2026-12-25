from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError

from apps.products.models import Product


def photo(photo_id):
    return f'https://images.unsplash.com/photo-{photo_id}?w=800&h=600&fit=crop'


# 최신순 목록에서 사진 있는 상품이 앞에 오도록 뒤쪽에 둠
# 이름, 카테고리, 가격, 재고, 설명, 사진 주소 (카테고리는 frontend/src/constants/categories.ts와 같은 이름)
SAMPLE_PRODUCTS = [
    ('신선한 상추', '채소류', 3000, 50, '아침에 수확한 신선한 상추입니다.', ''),
    ('달콤한 사과', '과일류', 8000, 30, '과즙이 풍부한 홍로 사과입니다.', ''),
    ('현미', '곡물류', 12000, 100, '영양가 높은 현미입니다.', ''),
    ('신선한 돼지고기', '육류', 25000, 20, '엄선된 돼지고기입니다.', ''),
    ('신선한 고등어', '수산물', 15000, 15, '바다에서 갓 잡은 고등어입니다.', ''),
    ('신선한 토마토', '채소류', 5000, 50,
     '방금 수확한 신선한 토마토입니다. 햇볕을 충분히 받아 당도가 높고, 비타민C가 풍부합니다. '
     '샐러드나 요리에 활용하기 좋은 프리미엄 토마토입니다. (경기도 안성 · 김농부)',
     photo('1546094096-0df4bcaaa337')),
    ('달콤한 딸기', '과일류', 15000, 30, '프리미엄, 당도높음 (충청남도 논산 · 이농부)',
     photo('1464965911861-746a04b4bca6')),
    ('유기농 당근', '채소류', 3000, 100, '유기농, 비타민A (강원도 횡성 · 박농부)',
     photo('1598170845058-32b9d6a5da37')),
    ('신선한 양파', '채소류', 2000, 200, '신선, 양질 (경상북도 의성 · 최농부)',
     photo('1508747703725-719777637510')),
    ('달콤한 포도', '과일류', 12000, 40, '프리미엄, 당도높음 (충청북도 영동 · 정농부)',
     photo('1596363505729-4190a9506133')),
    ('유기농 감자', '채소류', 4000, 150, '유기농, 저탄수화물 (강원도 평창 · 한농부)',
     photo('1518977676601-b53f82aba655')),
]


class Command(BaseCommand):
    help = '샘플 상품을 넣습니다. 같은 이름의 상품이 이미 있으면 건드리지 않습니다.'

    def handle(self, *args, **options):
        owner = get_user_model().objects.filter(is_superuser=True).order_by('id').first()
        if owner is None:
            raise CommandError(
                '상품을 등록할 관리자 계정이 없습니다. 먼저 python manage.py createsuperuser 를 실행하세요.')

        added = 0
        for name, category, price, stock, description, image_url in SAMPLE_PRODUCTS:
            if Product.objects.filter(name=name).exists():
                continue
            Product.objects.create(
                name=name, category=category, price=price, stock=stock,
                description=description, image_url=image_url, created_by=owner)
            added += 1

        self.stdout.write(f'샘플 상품 {added}개 추가, {len(SAMPLE_PRODUCTS) - added}개는 이미 있어 건너뜀')
