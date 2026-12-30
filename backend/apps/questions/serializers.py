from rest_framework import serializers

from apps.products.models import Product

from .models import Question


class QuestionSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source='product.name')
    writer = serializers.CharField(source='user.masked_name')
    is_hidden = serializers.SerializerMethodField()
    can_answer = serializers.SerializerMethodField()
    can_delete = serializers.SerializerMethodField()

    class Meta:
        model = Question
        fields = ['id', 'product', 'product_name', 'writer', 'body', 'is_secret', 'is_hidden', 'answer', 'answered_at',
                  'created_at', 'can_answer', 'can_delete']
        read_only_fields = fields

    def to_representation(self, question):
        data = super().to_representation(question)
        if data['is_hidden']:
            data['body'] = data['answer'] = ''
        return data

    def get_is_hidden(self, obj):
        """지금 보는 사람이 읽을 수 없는 비밀글인지"""
        return not obj.is_readable_by(self.context['request'].user)

    def get_can_answer(self, obj):
        return obj.product.created_by_id == self.context['request'].user.id

    def get_can_delete(self, obj):
        user = self.context['request'].user
        return user.is_staff or obj.user_id == user.id


class QuestionCreateSerializer(serializers.Serializer):
    product = serializers.PrimaryKeyRelatedField(
        queryset=Product.objects.filter(is_active=True), error_messages={'does_not_exist': '판매하지 않는 상품입니다.'})
    body = serializers.CharField(max_length=1000)
    is_secret = serializers.BooleanField(default=False)

    def validate_product(self, product):
        if product.created_by_id == self.context['request'].user.id:
            raise serializers.ValidationError('내가 올린 상품에는 문의할 수 없습니다.')
        return product


class AnswerSerializer(serializers.Serializer):
    answer = serializers.CharField(max_length=1000)
