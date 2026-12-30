from django.contrib.auth import get_user_model
from django.utils import translation
from rest_framework import generics, status
from rest_framework.filters import SearchFilter
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import AllowAny, BasePermission, IsAdminUser, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenViewBase

from .consent import ConsentSerializer, MarketingSerializer, marketing, record
from .models import Consent
from .serializers import (
    LoginSerializer, MemberSerializer, PasswordChangeSerializer, ProfileSerializer, ProfileUpdateSerializer,
    RefreshSerializer, RegisterSerializer, ShippingSerializer, UserSerializer
)


# Create your views here.


def login_response(request, user, status_code):
    """로그인과 회원가입이 똑같이 내려주는 토큰과 회원 정보"""
    refresh = RefreshToken.for_user(user)
    return Response({
        'token': str(refresh.access_token),
        'refresh_token': str(refresh),
        'user': UserSerializer(user, context={'request': request}).data,
    }, status=status_code)


class LoginView(APIView):
    # No authentication here: an expired token in the header must not block a new login
    authentication_classes = []
    permission_classes = [AllowAny]
    
    def post(self, request):
        serializer = LoginSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        return login_response(request, serializer.validated_data['user'], status.HTTP_200_OK)


class RegisterView(APIView):
    """회원가입. 가입하면 바로 로그인됨"""
    authentication_classes = []
    permission_classes = [AllowAny]
    
    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        # 빈 칸, 이메일 형식 같은 기본 안내를 한국어로 보여줌
        with translation.override('ko'):
            serializer.is_valid(raise_exception=True)
        return login_response(request, serializer.save(), status.HTTP_201_CREATED)


class ProfileView(APIView):
    permission_classes = [IsAuthenticated]
    
    def get(self, request):
        return Response(ProfileSerializer(request.user, context={'request': request}).data)

    def patch(self, request):
        """이름과 배송지만 바꿀 수 있음. 휴대폰번호는 인증이 필요해서 여기서 바꾸지 않음"""
        serializer = ProfileUpdateSerializer(request.user, data=request.data, partial=True)
        with translation.override('ko'):
            serializer.is_valid(raise_exception=True)
        serializer.save()
        return self.get(request)


class ConsentView(APIView):
    """동의받기 전에 가입했거나 약관이 바뀐 회원의 동의(POST)와 광고 수신 바꾸기(PATCH)"""
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = ConsentSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.record_for(request.user, serializer.validated_data)
        return Response(UserSerializer(request.user, context={'request': request}).data)

    def patch(self, request):
        serializer = MarketingSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        agreed = serializer.validated_data['agree_marketing']
        if marketing(request.user)['agreed'] != agreed:
            record(request.user, Consent.Kind.MARKETING, agreed=agreed)
        return Response(marketing(request.user))


class PasswordView(APIView):
    """비밀번호 바꾸기. 다른 기기의 로그인은 끊기고, 이 기기는 새로 받은 토큰으로 이어짐"""
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = PasswordChangeSerializer(data=request.data, context={'request': request})
        with translation.override('ko'):
            serializer.is_valid(raise_exception=True)
        request.user.set_password(serializer.validated_data['password'])
        request.user.save(update_fields=['password'])
        return login_response(request, request.user, status.HTTP_200_OK)


class IsSellerOrAdmin(BasePermission):
    message = '입점한 판매자와 관리자만 쓸 수 있습니다.'

    def has_permission(self, request, view):
        user = request.user
        return user.is_authenticated and (user.is_seller or user.is_staff)


class ShippingView(generics.RetrieveUpdateAPIView):
    """내 배송비 설정 (판매자와 관리자)"""
    serializer_class = ShippingSerializer
    permission_classes = [IsSellerOrAdmin]
    http_method_names = ['get', 'patch', 'options']

    def get_object(self):
        return self.request.user

    def patch(self, request, *args, **kwargs):
        with translation.override('ko'):
            return super().patch(request, *args, **kwargs)


class MemberPagination(PageNumberPagination):
    page_size = 20


class MemberListView(generics.ListAPIView):
    """회원 목록 (관리자만). 판매자 신청이 먼저 나옴. ?search= 로 아이디·이메일 검색"""
    queryset = get_user_model().objects.order_by('-seller_requested', '-id')
    serializer_class = MemberSerializer
    permission_classes = [IsAdminUser]
    pagination_class = MemberPagination
    filter_backends = [SearchFilter]
    search_fields = ['username', 'email']


class MemberDetailView(generics.UpdateAPIView):
    """판매자 지정·해제와 신청 거절 (관리자만)"""
    queryset = get_user_model().objects.all()
    serializer_class = MemberSerializer
    permission_classes = [IsAdminUser]
    http_method_names = ['patch', 'options']


class TokenRefreshView(TokenViewBase):
    serializer_class = RefreshSerializer
