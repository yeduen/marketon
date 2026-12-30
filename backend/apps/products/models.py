from django.core.validators import RegexValidator
from django.db import models
from django.contrib.auth import get_user_model

User = get_user_model()


class Category(models.Model):
    """
    상품 카테고리 (상품은 Product.category에 이름으로 연결)
    """
    name = models.CharField(max_length=100, unique=True, verbose_name="이름")
    description = models.CharField(max_length=200, blank=True, verbose_name="설명")
    emoji = models.CharField(max_length=16, blank=True, verbose_name="아이콘")
    color = models.CharField(
        max_length=7,
        default='#27804A',
        validators=[RegexValidator(r'^#[0-9A-Fa-f]{6}\Z', '색상은 #27804A 같은 형식이어야 합니다.')],
        verbose_name="색상"
    )
    order = models.PositiveIntegerField(default=0, verbose_name="순서")

    class Meta:
        verbose_name = '카테고리'
        verbose_name_plural = '카테고리들'
        ordering = ['order', 'id']

    def __str__(self):
        return self.name


class ProductQuerySet(models.QuerySet):
    def for_cards(self):
        """ProductSerializer에 필요한 후기 별점, 판매자, 사진을 한 번에 가져옴"""
        return (self.annotate(rating=models.Avg('reviews__rating'), review_count=models.Count('reviews'))
                .select_related('created_by').prefetch_related('images'))


class Product(models.Model):
    """
    상품 모델
    """
    name = models.CharField(max_length=200, verbose_name="상품명")
    description = models.TextField(verbose_name="상품 설명")
    price = models.DecimalField(max_digits=10, decimal_places=2, verbose_name="가격")
    category = models.CharField(max_length=100, verbose_name="카테고리")
    stock = models.PositiveIntegerField(default=0, verbose_name="재고")
    image_url = models.URLField(
        max_length=500,
        blank=True,
        verbose_name="외부 이미지 주소",
        help_text="업로드한 이미지가 없을 때 대신 보여줄 사진 주소"
    )
    is_active = models.BooleanField(default=True, verbose_name="활성화")
    created_by = models.ForeignKey(User, on_delete=models.CASCADE, verbose_name="생성자")
    created_at = models.DateTimeField(auto_now_add=True, verbose_name="생성일")
    updated_at = models.DateTimeField(auto_now=True, verbose_name="수정일")

    objects = ProductQuerySet.as_manager()

    class Meta:
        db_table = 'products_product'
        verbose_name = '상품'
        verbose_name_plural = '상품들'
        ordering = ['-created_at']

    def __str__(self):
        return self.name

    @property
    def main_image(self):
        """메인 이미지 (첫 번째 이미지)"""
        return self.images.first()

    @property
    def image_count(self):
        """이미지 개수"""
        return self.images.count()


class ProductImage(models.Model):
    """
    상품 이미지 모델 (M2O)
    """
    product = models.ForeignKey(
        Product, 
        on_delete=models.CASCADE, 
        related_name='images',
        verbose_name="상품"
    )
    image = models.ImageField(
        upload_to='products/%Y/%m/%d/', 
        verbose_name="이미지"
    )
    alt_text = models.CharField(
        max_length=200, 
        blank=True, 
        verbose_name="대체 텍스트"
    )
    order = models.PositiveIntegerField(
        default=0, 
        verbose_name="순서"
    )
    is_main = models.BooleanField(
        default=False, 
        verbose_name="메인 이미지 여부"
    )
    created_at = models.DateTimeField(auto_now_add=True, verbose_name="생성일")

    class Meta:
        db_table = 'products_productimage'
        verbose_name = '상품 이미지'
        verbose_name_plural = '상품 이미지들'
        ordering = ['order', 'created_at']
        unique_together = ['product', 'order']

    def __str__(self):
        return f"{self.product.name} - 이미지 {self.order}"

    def save(self, *args, **kwargs):
        # 메인 이미지가 변경되면 기존 메인 이미지 해제
        if self.is_main:
            ProductImage.objects.filter(
                product=self.product, 
                is_main=True
            ).exclude(id=self.id).update(is_main=False)
        super().save(*args, **kwargs)


class ProductDetailBlock(models.Model):
    """상세페이지의 한 칸. 글이나 사진 하나이며 order 순서대로 보여줌"""
    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name='detail')
    text = models.TextField(blank=True)
    image = models.ImageField(upload_to='products/detail/%Y/%m/', blank=True)
    order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        ordering = ['order', 'id']
