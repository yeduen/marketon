from django.contrib.auth import authenticate, get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from rest_framework import serializers
from rest_framework_simplejwt.authentication import JWTAuthentication
from rest_framework_simplejwt.tokens import RefreshToken

from apps.notifications import events

from .consent import ConsentSerializer, marketing, needs_consent
from .phone import read_phone_token


class UserSerializer(serializers.ModelSerializer):
    needs_consent = serializers.SerializerMethodField()

    class Meta:
        model = get_user_model()
        fields = ['id', 'username', 'email', 'first_name', 'last_name', 'profile_image', 'is_staff', 'is_seller',
                  'seller_requested', 'needs_consent']
        read_only_fields = fields

    def get_needs_consent(self, user) -> bool:
        return needs_consent(user)


class ProfileSerializer(UserSerializer):
    """본인에게만 보이는 정보. 주문할 때 배송지를 미리 채우는 데 씀"""
    # 구글·카카오로 가입한 사람은 비밀번호가 없음
    has_password = serializers.BooleanField(source='has_usable_password', read_only=True)
    marketing = serializers.SerializerMethodField()

    class Meta(UserSerializer.Meta):
        fields = UserSerializer.Meta.fields + [
            'phone_number', 'postal_code', 'address', 'address_detail', 'has_password', 'marketing']
        read_only_fields = fields

    def get_marketing(self, user):
        return marketing(user)


class ProfileUpdateSerializer(serializers.ModelSerializer):
    postal_code = serializers.RegexField(
        r'^[0-9]{5}\Z', error_messages={'invalid': '우편번호는 숫자 5자리입니다.'})
    address = serializers.CharField(max_length=200)

    class Meta:
        model = get_user_model()
        fields = ['first_name', 'postal_code', 'address', 'address_detail']


class ShippingSerializer(serializers.ModelSerializer):
    """판매자가 정하는 자기 배송비"""
    class Meta:
        model = get_user_model()
        fields = ['shipping_fee', 'free_shipping_over']


class MemberSerializer(serializers.ModelSerializer):
    """관리자가 보는 회원 정보. 판매자 여부와 신청 상태만 바꿀 수 있음"""
    class Meta:
        model = get_user_model()
        fields = ['id', 'username', 'email', 'phone_number', 'address', 'is_staff', 'is_seller',
                  'seller_requested', 'date_joined']
        read_only_fields = ['id', 'username', 'email', 'phone_number', 'address', 'is_staff', 'date_joined']

    def update(self, instance, validated_data):
        # 판매자로 지정하면 신청도 처리된 것으로 봄
        if validated_data.get('is_seller'):
            validated_data['seller_requested'] = False
        approved = validated_data.get('is_seller') and not instance.is_seller
        member = super().update(instance, validated_data)
        if approved:
            events.seller_approved(member, self.context['request'].user)
        return member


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


def check_new_password(password, user):
    """아이디·이메일과 비슷한 비밀번호도 걸러냄"""
    try:
        validate_password(password, user)
    except DjangoValidationError as error:
        raise serializers.ValidationError({'password': [
            PASSWORD_MESSAGES.get(item.code, item.messages[0]) for item in error.error_list]})


class NewPasswordSerializer(serializers.Serializer):
    password = serializers.CharField(trim_whitespace=False, max_length=128)
    password_confirm = serializers.CharField(trim_whitespace=False)

    def validate(self, attrs):
        if attrs['password'] != attrs['password_confirm']:
            raise serializers.ValidationError({'password_confirm': '비밀번호가 서로 다릅니다.'})
        return attrs


class PasswordChangeSerializer(NewPasswordSerializer):
    current_password = serializers.CharField(trim_whitespace=False)

    def validate(self, attrs):
        user = self.context['request'].user
        # 비밀번호가 없는 구글·카카오 회원도 여기서 걸러짐
        if not user.check_password(attrs['current_password']):
            raise serializers.ValidationError({'current_password': '지금 비밀번호가 맞지 않습니다.'})
        attrs = super().validate(attrs)
        check_new_password(attrs['password'], user)
        return attrs


class MemberInfoSerializer(ConsentSerializer):
    """아이디로 가입하든 구글로 가입하든 똑같이 받는 정보"""
    member_type = serializers.ChoiceField(choices=['buyer', 'seller'])
    phone_token = serializers.CharField()
    postal_code = serializers.RegexField(
        r'^[0-9]{5}\Z', error_messages={'invalid': '우편번호는 숫자 5자리입니다.'})
    address = serializers.CharField(max_length=200)
    address_detail = serializers.CharField(max_length=100, allow_blank=True, default='')

    def validate_phone_token(self, value):
        phone = read_phone_token(value)
        if phone is None:
            raise serializers.ValidationError('휴대폰 인증을 다시 해주세요.')
        if get_user_model().objects.filter(phone_number=phone).exists():
            raise serializers.ValidationError('이미 가입된 휴대폰번호입니다.')
        return phone

    @transaction.atomic
    def create_member(self, validated_data, **account):
        consents = {name: validated_data.pop(name) for name in ConsentSerializer().fields}
        # 판매자로 가입해도 관리자가 승인하기 전에는 상품을 등록할 수 없음
        member = get_user_model().objects.create_user(
            phone_number=validated_data.pop('phone_token'),
            seller_requested=validated_data.pop('member_type') == 'seller',
            **validated_data, **account)
        self.record_for(member, consents)
        if member.seller_requested:
            events.seller_applied(member)
        return member


class EmailSerializer(serializers.Serializer):
    email = serializers.EmailField(max_length=254)

    def validate_email(self, value):
        if get_user_model().objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError('이미 가입된 이메일입니다.')
        return value


class RegisterSerializer(EmailSerializer, MemberInfoSerializer):
    username = serializers.RegexField(
        r'^[A-Za-z0-9_]{4,20}\Z',
        error_messages={'invalid': '아이디는 영문, 숫자, 밑줄(_)로 4~20자여야 합니다.'})
    password = serializers.CharField(trim_whitespace=False, max_length=128)
    password_confirm = serializers.CharField(trim_whitespace=False)

    # 대소문자만 다른 아이디·이메일로 다른 사람인 척하지 못하게 함
    def validate_username(self, value):
        if get_user_model().objects.filter(username__iexact=value).exists():
            raise serializers.ValidationError('이미 사용 중인 아이디입니다.')
        return value

    def validate(self, attrs):
        if attrs['password'] != attrs.pop('password_confirm'):
            raise serializers.ValidationError({'password_confirm': '비밀번호가 서로 다릅니다.'})
        check_new_password(attrs['password'], get_user_model()(username=attrs['username'], email=attrs['email']))
        return attrs

    def create(self, validated_data):
        return self.create_member(validated_data)


class RefreshSerializer(serializers.Serializer):
    refresh_token = serializers.CharField()

    def validate(self, attrs):
        # An invalid or expired token raises TokenError, which the view turns into a 401
        refresh = RefreshToken(attrs['refresh_token'])
        # 이용이 막혔거나 비밀번호가 바뀐 뒤의 옛 로그인이면 401
        JWTAuthentication().get_user(refresh)
        return {'token': str(refresh.access_token)}
