from django.contrib.auth import authenticate, get_user_model
from rest_framework import serializers
from rest_framework_simplejwt.tokens import RefreshToken


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = get_user_model()
        fields = ['id', 'username', 'email', 'first_name', 'last_name', 'profile_image', 'is_staff', 'is_seller']
        read_only_fields = fields


class MemberSerializer(serializers.ModelSerializer):
    """관리자가 보는 회원 정보. 판매자 여부만 바꿀 수 있음"""
    class Meta:
        model = get_user_model()
        fields = ['id', 'username', 'email', 'is_staff', 'is_seller', 'date_joined']
        read_only_fields = ['id', 'username', 'email', 'is_staff', 'date_joined']


class LoginSerializer(serializers.Serializer):
    username = serializers.CharField()
    password = serializers.CharField(trim_whitespace=False)

    def validate(self, attrs):
        # authenticate() also returns None for inactive users
        user = authenticate(self.context['request'], **attrs)
        if user is None:
            raise serializers.ValidationError('Invalid username or password.')
        return {'user': user}


class RefreshSerializer(serializers.Serializer):
    refresh_token = serializers.CharField()

    def validate(self, attrs):
        # An invalid or expired token raises TokenError, which the view turns into a 401
        refresh = RefreshToken(attrs['refresh_token'])
        return {'token': str(refresh.access_token)}
