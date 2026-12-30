"""약관과 개인정보 동의: 가입할 때, 기존 회원에게, 주문할 때 받고 언제 어떤 내용에 동의했는지 남김"""
from rest_framework import serializers

from .models import Consent

# 약관과 개인정보처리방침의 시행일. 글은 frontend/src/legal에 있고 version.ts와 같아야 함.
# 올리면 모든 회원이 다시 동의해야 하므로, 내용이 크게 바뀔 때만 올림
LEGAL_VERSION = '2026-12-30'
REQUIRED = [Consent.Kind.AGE, Consent.Kind.TERMS, Consent.Kind.PRIVACY]


def record(user, *kinds, agreed=True):
    Consent.objects.bulk_create(
        [Consent(user=user, kind=kind, version=LEGAL_VERSION, agreed=agreed) for kind in kinds])


def needs_consent(user):
    """지금 약관에 아직 동의하지 않은 회원인지"""
    agreed = user.consents.filter(version=LEGAL_VERSION, kind__in=REQUIRED, agreed=True)
    return agreed.values('kind').distinct().count() < len(REQUIRED)


def marketing(user):
    """광고 수신 동의의 지금 상태와 마지막으로 바꾼 때"""
    last = user.consents.filter(kind=Consent.Kind.MARKETING).last()
    return {'agreed': bool(last and last.agreed), 'changed_at': last and last.created_at}


class MustAgreeField(serializers.BooleanField):
    def __init__(self, message, **kwargs):
        super().__init__(error_messages={'required': message, 'invalid': message, 'null': message}, **kwargs)
        self.message = message

    def to_internal_value(self, data):
        if super().to_internal_value(data) is not True:
            raise serializers.ValidationError(self.message)
        return True


class LegalVersionSerializer(serializers.Serializer):
    """화면에서 본 약관이 지금 것인지 확인함. 창을 오래 열어 두면 옛 약관일 수 있음"""
    legal_version = serializers.CharField()

    def validate_legal_version(self, value):
        if value != LEGAL_VERSION:
            raise serializers.ValidationError('약관이 바뀌었습니다. 화면을 새로고침한 뒤 다시 동의해주세요.')
        return value


class ConsentSerializer(LegalVersionSerializer):
    """가입하거나 약관이 바뀌었을 때 받는 동의"""
    agree_age = MustAgreeField('만 14세 이상만 가입할 수 있습니다.')
    agree_terms = MustAgreeField('이용약관에 동의해주세요.')
    agree_privacy = MustAgreeField('개인정보 수집·이용에 동의해주세요.')
    agree_marketing = serializers.BooleanField(default=False)

    @staticmethod
    def record_for(user, consents):
        """광고를 고르지 않았으면 전에 고른 것을 그대로 둠"""
        record(user, *REQUIRED, *([Consent.Kind.MARKETING] if consents['agree_marketing'] else []))


class MarketingSerializer(serializers.Serializer):
    agree_marketing = serializers.BooleanField()


class SharingSerializer(LegalVersionSerializer):
    """주문할 때마다 받는 동의. 판매자가 누구인지 주문할 때 정해지므로 가입할 때 미리 받지 않음"""
    agree_sharing = MustAgreeField('판매자에게 배송 정보를 제공하는 데 동의해주세요.')
