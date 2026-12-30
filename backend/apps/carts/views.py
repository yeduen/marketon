from django.db import transaction
from django.shortcuts import get_object_or_404
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.products.models import Product

from .models import CartItem, split_by_seller
from .serializers import CartAddSerializer, CartItemSerializer


def check_problem(item):
    if item.problem:
        raise ValidationError({'detail': item.problem})


class CartView(APIView):
    """내 장바구니. 담기·수량 변경·삭제도 모두 바뀐 장바구니 전체를 돌려줌"""
    permission_classes = [IsAuthenticated]

    def cart_response(self):
        items = list(
            self.request.user.cart_items.select_related('product__created_by').prefetch_related('product__images'))
        sellers = split_by_seller(items)
        return Response({
            'items': CartItemSerializer(items, many=True, context={'request': self.request}).data,
            'sellers': [{
                'seller': group.seller.shop_label,
                'item_ids': [item.id for item in group.items],
                'items_price': f'{group.items_price:.2f}',
                'shipping_fee': group.shipping_fee,
                'free_shipping_over': group.seller.free_shipping_over,
            } for group in sellers],
            'shipping_fee': sum(group.shipping_fee for group in sellers),
            'total_price': f'{sum(group.total_price for group in sellers):.2f}',
        })

    def get(self, request):
        return self.cart_response()


class CartItemListView(CartView):
    http_method_names = ['post', 'options']

    def post(self, request):
        serializer = CartAddSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        product = get_object_or_404(Product, pk=serializer.validated_data['product_id'], is_active=True)
        with transaction.atomic():
            # 이미 담은 상품이면 수량을 더함
            item, created = CartItem.objects.get_or_create(
                user=request.user, product=product, defaults={'quantity': serializer.validated_data['quantity']})
            if not created:
                already = item.quantity
                item.quantity += serializer.validated_data['quantity']
                if already <= product.stock < item.quantity:
                    raise ValidationError(
                        {'detail': f'재고가 {product.stock}개인데 이미 {already}개를 담아 더 담을 수 없습니다.'})
            check_problem(item)
            item.save()
        return self.cart_response()


class CartItemView(CartView):
    http_method_names = ['patch', 'delete', 'options']

    def patch(self, request, pk):
        item = get_object_or_404(request.user.cart_items.select_related('product'), pk=pk)
        serializer = CartItemSerializer(item, data=request.data)
        serializer.is_valid(raise_exception=True)
        item.quantity = serializer.validated_data['quantity']
        check_problem(item)
        item.save()
        return self.cart_response()

    def delete(self, request, pk):
        get_object_or_404(request.user.cart_items, pk=pk).delete()
        return self.cart_response()
