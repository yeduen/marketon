"""판매자가 구매자에게 보여주는 상점 이름, 지역, 소개, 사진"""
from django.contrib.auth import get_user_model
from django.db.models import Q
from django.shortcuts import get_object_or_404
from django.utils import translation
from rest_framework import generics, serializers
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from .permissions import IsSellerOrAdmin

MAX_PHOTO_SIZE = 5 * 1024 * 1024


def name_key(name):
    """띄어쓰기나 대소문자만 다른 이름을 같은 이름으로 봄"""
    return ''.join(name.split()).casefold()


class ShopSerializer(serializers.ModelSerializer):
    """판매자가 고치는 자기 상점 정보"""
    shop_name = serializers.CharField(max_length=30, error_messages={'null': '상점 이름을 입력해주세요.'})
    shop_photo = serializers.ImageField(source='profile_image', allow_null=True, required=False)

    class Meta:
        model = get_user_model()
        fields = ['id', 'shop_name', 'shop_region', 'shop_intro', 'shop_photo']

    def validate_shop_name(self, value):
        value = ' '.join(value.split())
        key = name_key(value)
        if not self.instance.is_staff and ('마켓온' in key or 'marketon' in key):
            raise serializers.ValidationError('마켓온으로 보일 수 있는 이름은 쓸 수 없습니다.')
        taken = get_user_model().objects.exclude(pk=self.instance.pk).exclude(shop_name=None)
        if any(name_key(name) == key for name in taken.values_list('shop_name', flat=True)):
            raise serializers.ValidationError('다른 판매자가 쓰고 있는 이름입니다.')
        return value

    def validate_shop_photo(self, value):
        if value and value.size > MAX_PHOTO_SIZE:
            raise serializers.ValidationError('사진은 5MB보다 작아야 합니다.')
        return value


class ShopView(generics.RetrieveUpdateAPIView):
    """내 상점 정보 (판매자와 관리자)"""
    serializer_class = ShopSerializer
    permission_classes = [IsSellerOrAdmin]
    http_method_names = ['get', 'patch', 'options']

    def get_object(self):
        return self.request.user

    def patch(self, request, *args, **kwargs):
        with translation.override('ko'):
            return super().patch(request, *args, **kwargs)


class SellerView(APIView):
    """누구나 보는 판매자 소개. 아이디, 연락처, 주소는 내려주지 않음"""
    permission_classes = [AllowAny]

    def get(self, request, pk):
        sellers = get_user_model().objects.filter(Q(is_seller=True) | Q(is_staff=True), is_active=True)
        seller = get_object_or_404(sellers, pk=pk)
        photo = seller.profile_image
        return Response({
            **seller.shop,
            'intro': seller.shop_intro,
            'photo': request.build_absolute_uri(photo.url) if photo else None,
        })
