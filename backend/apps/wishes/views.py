from django.shortcuts import get_object_or_404
from rest_framework import generics
from rest_framework.exceptions import ValidationError
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.products.models import Product
from apps.products.serializers import ProductSerializer

from .models import MAX_WISHES


class WishPagination(PageNumberPagination):
    page_size = 20


class WishListView(generics.ListAPIView):
    """내가 찜한 상품. 최근에 찜한 것부터이고, 숨긴 상품은 다시 팔 때까지 뺌"""
    serializer_class = ProductSerializer
    permission_classes = [IsAuthenticated]
    pagination_class = WishPagination

    def get_queryset(self):
        return (Product.objects.filter(wishes__user=self.request.user, is_active=True)
                .for_cards().order_by('-wishes__id'))


class WishIdsView(APIView):
    """상품마다 하트를 칠할지 알 수 있게, 찜한 상품의 번호만"""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(list(request.user.wishes.filter(product__is_active=True).values_list('product_id', flat=True)))


class WishView(APIView):
    """찜하기와 빼기. 여러 번 보내도 결과가 같음"""
    permission_classes = [IsAuthenticated]

    def put(self, request, product_id):
        product = get_object_or_404(Product, pk=product_id, is_active=True)
        wishes = request.user.wishes
        if wishes.count() >= MAX_WISHES and not wishes.filter(product=product).exists():
            raise ValidationError({'detail': f'상품은 {MAX_WISHES}개까지 찜할 수 있습니다.'})
        wishes.get_or_create(product=product)
        return Response(status=204)

    def delete(self, request, product_id):
        request.user.wishes.filter(product=product_id).delete()
        return Response(status=204)
