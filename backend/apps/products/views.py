from rest_framework import viewsets, status, parsers
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import IsAuthenticatedOrReadOnly
from django.db import transaction, models
from django.shortcuts import get_object_or_404

from .models import Category, Product, ProductImage
from .permissions import CanCreateProduct, IsAdminOrReadOnly, IsOwnerOrAdminOrReadOnly
from .serializers import (
    CategorySerializer,
    ProductSerializer, ProductDetailSerializer, ProductCreateSerializer, ProductUpdateSerializer,
    ProductImageSerializer, ProductImageUpdateSerializer, ProductImageReorderSerializer
)


class CategoryViewSet(viewsets.ModelViewSet):
    """
    카테고리 ViewSet (조회는 누구나, 추가·수정·삭제는 관리자만)
    """
    queryset = Category.objects.all()
    serializer_class = CategorySerializer
    permission_classes = [IsAdminOrReadOnly]
    pagination_class = None

    def perform_destroy(self, instance):
        count = Product.objects.filter(category=instance.name).count()
        if count:
            raise ValidationError(
                {'detail': f'상품이 {count}개 있어서 삭제할 수 없습니다. 상품의 카테고리를 먼저 바꿔주세요.'})
        instance.delete()


class ProductPagination(PageNumberPagination):
    page_size = 20
    page_size_query_param = 'page_size'
    max_page_size = 100


class ProductViewSet(viewsets.ModelViewSet):
    """
    상품 ViewSet (조회는 누구나, 등록은 입점 판매자와 관리자, 수정·삭제는 등록한 사람과 관리자만)
    """
    queryset = Product.objects.all()
    permission_classes = [IsAuthenticatedOrReadOnly, CanCreateProduct, IsOwnerOrAdminOrReadOnly]
    ordering_choices = ('price', '-price', 'created_at', '-created_at')
    pagination_class = ProductPagination
    parser_classes = [parsers.MultiPartParser, parsers.FormParser, parsers.JSONParser]
    
    def get_serializer_class(self):
        if self.action == 'create':
            return ProductCreateSerializer
        elif self.action in ['update', 'partial_update']:
            return ProductUpdateSerializer
        elif self.action == 'retrieve':
            return ProductDetailSerializer
        return ProductSerializer

    def get_queryset(self):
        queryset = Product.objects.all()
        
        # 숨긴 상품은 등록한 사람과 관리자에게만 보임 (로그인하지 않으면 id가 None이라 해당 없음)
        user = self.request.user
        if not user.is_staff:
            queryset = queryset.filter(models.Q(is_active=True) | models.Q(created_by=user.id))
        
        # 내가 등록한 상품만
        if self.request.query_params.get('mine') == 'true':
            queryset = queryset.filter(created_by=user.id)
        
        # 한 판매자의 상품만
        seller = self.request.query_params.get('seller')
        if seller:
            queryset = queryset.filter(created_by=seller) if seller.isdecimal() else queryset.none()
        
        # 검색 필터
        search = self.request.query_params.get('search', None)
        if search:
            queryset = queryset.filter(name__icontains=search)
        
        # 카테고리 필터
        category = self.request.query_params.get('category', None)
        if category:
            queryset = queryset.filter(category=category)
        
        # 활성화 상태 필터
        is_active = self.request.query_params.get('is_active', None)
        if is_active is not None:
            queryset = queryset.filter(is_active=is_active.lower() == 'true')
        
        # 정렬 (허용한 값만, 페이지가 섞이지 않도록 id로 순서 고정)
        ordering = self.request.query_params.get('ordering')
        if ordering not in self.ordering_choices:
            ordering = '-created_at'
        
        return (queryset.annotate(rating=models.Avg('reviews__rating'), review_count=models.Count('reviews'))
                .order_by(ordering, '-id').select_related('created_by').prefetch_related('images'))

    @action(detail=True, methods=['post'], url_path='reorder-images')
    def reorder_images(self, request, pk=None):
        """이미지 순서 변경"""
        product = self.get_object()
        serializer = ProductImageReorderSerializer(data=request.data, many=True)
        
        if serializer.is_valid():
            try:
                with transaction.atomic():
                    for item in serializer.validated_data:
                        image_id = item['image_id']
                        new_order = item['new_order']
                        
                        image = get_object_or_404(ProductImage, id=image_id, product=product)
                        
                        # 기존 순서와 같으면 건너뛰기
                        if image.order == new_order:
                            continue
                        
                        # 순서 변경
                        if image.order < new_order:
                            # 뒤로 이동: 중간 이미지들의 순서를 앞으로
                            ProductImage.objects.filter(
                                product=product,
                                order__gt=image.order,
                                order__lte=new_order
                            ).update(order=models.F('order') - 1)
                        else:
                            # 앞으로 이동: 중간 이미지들의 순서를 뒤로
                            ProductImage.objects.filter(
                                product=product,
                                order__gte=new_order,
                                order__lt=image.order
                            ).update(order=models.F('order') + 1)
                        
                        image.order = new_order
                        image.save()
                
                return Response({'message': '이미지 순서가 변경되었습니다.'})
            
            except Exception as e:
                return Response(
                    {'error': f'순서 변경 중 오류가 발생했습니다: {str(e)}'},
                    status=status.HTTP_500_INTERNAL_SERVER_ERROR
                )
        
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=True, methods=['patch'], url_path='update-image/(?P<image_id>[^/.]+)')
    def update_image(self, request, pk=None, image_id=None):
        """개별 이미지 정보 수정"""
        product = self.get_object()
        image = get_object_or_404(ProductImage, id=image_id, product=product)
        
        serializer = ProductImageUpdateSerializer(image, data=request.data, partial=True)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=True, methods=['delete'], url_path='delete-image/(?P<image_id>[^/.]+)')
    def delete_image(self, request, pk=None, image_id=None):
        """개별 이미지 삭제"""
        product = self.get_object()
        image = get_object_or_404(ProductImage, id=image_id, product=product)
        
        try:
            with transaction.atomic():
                # 이미지 삭제
                image.delete()
                
                # 남은 이미지들의 순서 재정렬
                remaining_images = product.images.order_by('order')
                for i, img in enumerate(remaining_images):
                    if img.order != i:
                        img.order = i
                        img.save()
                
                # 첫 번째 이미지를 메인으로 설정
                if remaining_images.exists() and not remaining_images.filter(is_main=True).exists():
                    first_image = remaining_images.first()
                    first_image.is_main = True
                    first_image.save()
            
            return Response({'message': '이미지가 삭제되었습니다.'})
        
        except Exception as e:
            return Response(
                {'error': f'이미지 삭제 중 오류가 발생했습니다: {str(e)}'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    @action(detail=True, methods=['post'], url_path='set-main-image/(?P<image_id>[^/.]+)')
    def set_main_image(self, request, pk=None, image_id=None):
        """메인 이미지 설정"""
        product = self.get_object()
        image = get_object_or_404(ProductImage, id=image_id, product=product)
        
        try:
            with transaction.atomic():
                # 기존 메인 이미지 해제
                product.images.filter(is_main=True).update(is_main=False)
                
                # 새 메인 이미지 설정
                image.is_main = True
                image.save()
            
            return Response({'message': '메인 이미지가 설정되었습니다.'})
        
        except Exception as e:
            return Response(
                {'error': f'메인 이미지 설정 중 오류가 발생했습니다: {str(e)}'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    @action(detail=False, methods=['get'], url_path='categories')
    def categories(self, request):
        """사용 가능한 카테고리 목록"""
        # 기본 정렬(created_at)이 남아 있으면 distinct가 중복을 걸러내지 못함
        categories = self.get_queryset().order_by('category').values_list('category', flat=True).distinct()
        return Response(list(categories))

    @action(detail=False, methods=['get'], url_path='search')
    def search(self, request):
        """상품 검색"""
        return self.list(request)
