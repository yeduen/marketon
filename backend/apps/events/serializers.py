from rest_framework import serializers

from apps.products.detail import BodySummarySerializer, BodyWriteMixin, DetailField

from .models import Event, EventBlock


class DayField(serializers.DateField):
    """화면의 날짜 칸은 비어 있으면 빈 글자를 보냄"""
    default_error_messages = {
        'required': '날짜를 골라주세요.', 'null': '날짜를 골라주세요.', 'invalid': '날짜가 올바르지 않습니다.'}

    def validate_empty_values(self, data):
        return super().validate_empty_values(None if data == '' else data)


class EventSerializer(BodySummarySerializer):
    """목록에 나오는 이벤트"""
    starts_on = DayField()
    ends_on = DayField(required=False, allow_null=True)
    status = serializers.ReadOnlyField()

    class Meta:
        model = Event
        fields = ['id', 'title', 'starts_on', 'ends_on', 'status', 'cover', 'excerpt']


class EventDetailSerializer(BodyWriteMixin, EventSerializer):
    """이벤트 하나를 읽고 쓸 때"""
    body = DetailField(model=EventBlock, name='이벤트', error_messages={'required': '내용을 넣어주세요.'})

    class Meta(EventSerializer.Meta):
        fields = EventSerializer.Meta.fields + ['body']

    def validate_body(self, blocks):
        if not blocks:
            raise serializers.ValidationError('내용을 글이나 사진으로 한 칸 이상 넣어주세요.')
        return blocks

    def validate(self, attrs):
        starts, ends = (attrs.get(name, getattr(self.instance, name, None)) for name in ('starts_on', 'ends_on'))
        if ends and ends < starts:
            raise serializers.ValidationError({'ends_on': ['끝나는 날은 시작하는 날보다 빠를 수 없습니다.']})
        return attrs
