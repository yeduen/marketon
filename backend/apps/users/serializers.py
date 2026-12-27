from django.contrib.auth import authenticate, get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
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


# Django 문구는 한국어 번역이 없거나 어색해서 직접 씀 (settings의 AUTH_PASSWORD_VALIDATORS와 맞춤)
PASSWORD_MESSAGES = {
    'password_too_short': '비밀번호는 8자 이상이어야 합니다.',
    'password_too_similar': '아이디나 이메일과 비슷한 비밀번호는 쓸 수 없습니다.',
    'password_too_common': '너무 흔한 비밀번호입니다. 다른 비밀번호를 써주세요.',
    'password_entirely_numeric': '숫자로만 된 비밀번호는 쓸 수 없습니다.',
}


class RegisterSerializer(serializers.Serializer):
    username = serializers.RegexField(
        r'^[A-Za-z0-9_]{4,20}\Z',
        error_messages={'invalid': '아이디는 영문, 숫자, 밑줄(_)로 4~20자여야 합니다.'})
    email = serializers.EmailField(max_length=254)
    password = serializers.CharField(trim_whitespace=False, max_length=128)
    password_confirm = serializers.CharField(trim_whitespace=False)

    # 대소문자만 다른 아이디·이메일로 다른 사람인 척하지 못하게 함
    def validate_username(self, value):
        if get_user_model().objects.filter(username__iexact=value).exists():
            raise serializers.ValidationError('이미 사용 중인 아이디입니다.')
        return value

    def validate_email(self, value):
        if get_user_model().objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError('이미 가입된 이메일입니다.')
        return value

    def validate(self, attrs):
        if attrs['password'] != attrs.pop('password_confirm'):
            raise serializers.ValidationError({'password_confirm': '비밀번호가 서로 다릅니다.'})
        try:
            # 아이디·이메일과 비슷한 비밀번호도 걸러냄
            validate_password(
                attrs['password'],
                get_user_model()(username=attrs['username'], email=attrs['email']))
        except DjangoValidationError as error:
            raise serializers.ValidationError({'password': [
                PASSWORD_MESSAGES.get(item.code, item.messages[0]) for item in error.error_list]})
        return attrs

    def create(self, validated_data):
        return get_user_model().objects.create_user(**validated_data)


class RefreshSerializer(serializers.Serializer):
    refresh_token = serializers.CharField()

    def validate(self, attrs):
        # An invalid or expired token raises TokenError, which the view turns into a 401
        refresh = RefreshToken(attrs['refresh_token'])
        return {'token': str(refresh.access_token)}
