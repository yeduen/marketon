from django.db import transaction
from django.db.models import Max
from rest_framework import serializers
from rest_framework.validators import UniqueValidator
from .detail import DetailField, save_blocks
from .models import Category, Product, ProductImage


class CategorySerializer(serializers.ModelSerializer):
    """카테고리 시리얼라이저"""
    products_count = serializers.SerializerMethodField()

    class Meta:
        model = Category
        fields = ['id', 'name', 'description', 'emoji', 'color', 'order', 'products_count']
        extra_kwargs = {
            'name': {'validators': [
                UniqueValidator(Category.objects.all(), message='이미 있는 카테고리 이름입니다.')
            ]},
        }

    def get_products_count(self, obj):
        # 숨긴 상품까지 세므로 관리자에게만 보여줌
        if self.context['request'].user.is_staff:
            return Product.objects.filter(category=obj.name).count()
        return None

    def create(self, validated_data):
        # 순서를 정하지 않으면 맨 뒤에 추가
        if 'order' not in validated_data:
            last = Category.objects.aggregate(last=Max('order'))['last']
            validated_data['order'] = 0 if last is None else last + 1
        return super().create(validated_data)

    @transaction.atomic
    def update(self, instance, validated_data):
        old_name = instance.name
        instance = super().update(instance, validated_data)
        # 상품은 카테고리를 이름으로 저장하므로 이름이 바뀌면 함께 바꿈
        if instance.name != old_name:
            Product.objects.filter(category=old_name).update(category=instance.name)
        return instance


class ProductImageSerializer(serializers.ModelSerializer):
    """상품 이미지 시리얼라이저"""
    image_url = serializers.SerializerMethodField()
    thumbnail_url = serializers.SerializerMethodField()

    class Meta:
        model = ProductImage
        fields = [
            'id', 'image', 'image_url', 'thumbnail_url', 
            'alt_text', 'order', 'is_main', 'created_at'
        ]
        read_only_fields = ['id', 'created_at']

    def get_image_url(self, obj):
        if obj.image:
            return self.context['request'].build_absolute_uri(obj.image.url)
        return None

    def get_thumbnail_url(self, obj):
        if obj.image:
            # 썸네일 URL 생성 (실제로는 썸네일 생성 로직 필요)
            return self.context['request'].build_absolute_uri(obj.image.url)
        return None


class ProductImageCreateSerializer(serializers.ModelSerializer):
    """상품 이미지 생성 시리얼라이저"""
    class Meta:
        model = ProductImage
        fields = ['image', 'alt_text', 'order', 'is_main']


class ProductSerializer(serializers.ModelSerializer):
    """상품 시리얼라이저 (읽기 전용)"""
    images = ProductImageSerializer(many=True, read_only=True)
    main_image = ProductImageSerializer(read_only=True)
    image_count = serializers.ReadOnlyField()
    created_by = serializers.SerializerMethodField()
    seller = serializers.ReadOnlyField(source='created_by.shop')
    can_edit = serializers.SerializerMethodField()
    shipping_fee = serializers.ReadOnlyField(source='created_by.shipping_fee')
    free_shipping_over = serializers.ReadOnlyField(source='created_by.free_shipping_over')
    # 후기의 평균 별점과 개수. 상품 화면과 목록에서만 셈
    rating = serializers.FloatField(read_only=True, default=None)
    review_count = serializers.IntegerField(read_only=True, default=0)

    class Meta:
        model = Product
        fields = [
            'id', 'name', 'description', 'price', 'category', 'stock',
            'is_active', 'created_by', 'seller', 'can_edit', 'created_at', 'updated_at',
            'image_url', 'images', 'main_image', 'image_count', 'shipping_fee', 'free_shipping_over',
            'rating', 'review_count'
        ]
        read_only_fields = ['id', 'created_at', 'updated_at']

    def get_created_by(self, obj):
        # 로그인 아이디이므로 로그인하지 않은 방문자에게는 숨김
        if self.context['request'].user.is_authenticated:
            return obj.created_by.username
        return None

    def get_can_edit(self, obj):
        user = self.context['request'].user
        return user.is_staff or obj.created_by_id == user.id


class ProductDetailSerializer(ProductSerializer):
    """상품 하나를 볼 때만 내려주는 상세페이지까지 포함"""
    detail = DetailField(read_only=True)

    class Meta(ProductSerializer.Meta):
        fields = ProductSerializer.Meta.fields + ['detail']


class ProductWriteMixin:
    """생성·수정 응답을 조회 응답과 같은 형식으로 반환 (id, 이미지 URL 포함)"""
    def to_representation(self, instance):
        return ProductDetailSerializer(instance, context=self.context).data

    def validate_category(self, value):
        # 이미 없어진 카테고리의 상품도 다른 내용은 고칠 수 있도록, 바뀌지 않았으면 통과
        unchanged = self.instance is not None and self.instance.category == value
        if not unchanged and not Category.objects.filter(name=value).exists():
            raise serializers.ValidationError('없는 카테고리입니다.')
        return value


class ProductCreateSerializer(ProductWriteMixin, serializers.ModelSerializer):
    """상품 생성 시리얼라이저"""
    images = ProductImageCreateSerializer(many=True, required=False)
    detail = DetailField(required=False)
    description = serializers.CharField(required=False, allow_blank=True)

    class Meta:
        model = Product
        fields = [
            'name', 'description', 'price', 'category', 'stock', 
            'is_active', 'images', 'detail'
        ]
        extra_kwargs = {'price': {'min_value': 0}}

    def validate(self, attrs):
        user = self.context['request'].user
        if not user.is_staff and not user.shop_name:
            raise serializers.ValidationError({'detail': ['상점 이름을 먼저 정해주세요.']})
        return attrs

    @transaction.atomic
    def create(self, validated_data):
        images_data = validated_data.pop('images', [])
        detail = validated_data.pop('detail', [])
        validated_data['created_by'] = self.context['request'].user
        
        # 상품 생성
        product = Product.objects.create(**validated_data)
        save_blocks(product.detail, detail)
        
        # 이미지들 생성
        for i, image_data in enumerate(images_data):
            if not image_data.get('order'):
                image_data['order'] = i
            if i == 0 and not image_data.get('is_main'):
                image_data['is_main'] = True
            
            ProductImage.objects.create(product=product, **image_data)
        
        return product


class ProductUpdateSerializer(ProductWriteMixin, serializers.ModelSerializer):
    """상품 수정 시리얼라이저"""
    images = ProductImageCreateSerializer(many=True, required=False)
    detail = DetailField(required=False)
    description = serializers.CharField(required=False, allow_blank=True)

    class Meta:
        model = Product
        fields = [
            'name', 'description', 'price', 'category', 'stock', 
            'is_active', 'images', 'detail'
        ]
        extra_kwargs = {'price': {'min_value': 0}}

    def validate_is_active(self, value):
        if value and self.instance.created_by.withdrawn_at:
            raise serializers.ValidationError('탈퇴한 판매자의 상품은 다시 팔 수 없습니다.')
        return value

    @transaction.atomic
    def update(self, instance, validated_data):
        images_data = validated_data.pop('images', None)
        detail = validated_data.pop('detail', None)
        
        # 상품 정보 업데이트
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()
        if detail is not None:
            save_blocks(instance.detail, detail)
        
        # 이미지 업데이트 (기존 이미지 모두 삭제 후 새로 생성)
        if images_data is not None:
            instance.images.all().delete()
            
            for i, image_data in enumerate(images_data):
                if not image_data.get('order'):
                    image_data['order'] = i
                if i == 0 and not image_data.get('is_main'):
                    image_data['is_main'] = True
                
                ProductImage.objects.create(product=instance, **image_data)
        
        return instance


class ProductImageReorderSerializer(serializers.Serializer):
    """이미지 순서 변경 시리얼라이저"""
    image_id = serializers.IntegerField()
    new_order = serializers.IntegerField(min_value=0)


class ProductImageUpdateSerializer(serializers.ModelSerializer):
    """이미지 개별 수정 시리얼라이저"""
    class Meta:
        model = ProductImage
        fields = ['alt_text', 'order', 'is_main']
