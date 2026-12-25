from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenViewBase

from .serializers import LoginSerializer, RefreshSerializer, UserSerializer


# Create your views here.


class LoginView(APIView):
    # No authentication here: an expired token in the header must not block a new login
    authentication_classes = []
    permission_classes = [AllowAny]
    
    def post(self, request):
        serializer = LoginSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        user = serializer.validated_data['user']
        refresh = RefreshToken.for_user(user)
        return Response({
            'token': str(refresh.access_token),
            'refresh_token': str(refresh),
            'user': UserSerializer(user, context={'request': request}).data,
        }, status=status.HTTP_200_OK)


class RegisterView(APIView):
    permission_classes = [AllowAny]
    
    def post(self, request):
        # Mock registration response
        return Response({
            'message': 'Registration endpoint - Mock implementation',
            'user_id': 1
        }, status=status.HTTP_201_CREATED)


class ProfileView(APIView):
    permission_classes = [IsAuthenticated]
    
    def get(self, request):
        return Response(UserSerializer(request.user, context={'request': request}).data)


class TokenRefreshView(TokenViewBase):
    serializer_class = RefreshSerializer
