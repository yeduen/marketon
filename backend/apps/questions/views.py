from django.db.models import Q
from django.utils import timezone, translation
from rest_framework import mixins, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import IsAuthenticated, IsAuthenticatedOrReadOnly
from rest_framework.response import Response

from apps.notifications import events

from .models import MAX_WAITING, Question
from .serializers import AnswerSerializer, QuestionCreateSerializer, QuestionSerializer


class QuestionPagination(PageNumberPagination):
    page_size = 20


class QuestionViewSet(mixins.ListModelMixin, viewsets.GenericViewSet):
    """
    상품 문의. 목록(?product=)은 누구나 보되 비밀글의 내용은 빼고 줌.
    묻기는 회원, 답변은 그 상품의 판매자, 지우기는 쓴 사람과 관리자만
    """
    serializer_class = QuestionSerializer
    permission_classes = [IsAuthenticatedOrReadOnly]
    pagination_class = QuestionPagination

    def get_queryset(self):
        user = self.request.user
        questions = Question.objects.select_related('user', 'product')
        if self.action == 'mine':
            return questions.filter(user=user)
        if self.action == 'received':
            questions = questions.received_by(user)
            return questions.waiting() if self.request.query_params.get('waiting') == 'true' else questions
        if self.action == 'list':
            product = self.request.query_params.get('product', '')
            if not product.isdecimal():
                return questions.none()
            questions = questions.filter(product=product)
            # 숨긴 상품은 등록한 사람과 관리자에게만 보임
            return questions if user.is_staff else questions.filter(
                Q(product__is_active=True) | Q(product__created_by=user.id))
        return questions

    def checked(self, serializer_class):
        serializer = serializer_class(data=self.request.data, context=self.get_serializer_context())
        with translation.override('ko'):
            serializer.is_valid(raise_exception=True)
        return serializer.validated_data

    def create(self, request):
        data = self.checked(QuestionCreateSerializer)
        if request.user.questions.waiting().count() >= MAX_WAITING:
            raise ValidationError({'detail': f'답변을 기다리는 문의가 {MAX_WAITING}개 있습니다. 답변을 받은 뒤 다시 남겨주세요.'})
        question = Question.objects.create(user=request.user, **data)
        events.question_asked(question)
        return Response(self.get_serializer(question).data, status=201)

    def destroy(self, request, pk=None):
        question = self.get_object()
        if question.user != request.user and not request.user.is_staff:
            raise PermissionDenied('문의를 남긴 사람과 관리자만 지울 수 있습니다.')
        question.delete()
        events.question_removed(question, request.user)
        return Response(status=204)

    @action(detail=True, methods=['post'])
    def answer(self, request, pk=None):
        question = self.get_object()
        if question.product.created_by_id != request.user.id:
            raise PermissionDenied('상품을 등록한 판매자만 답변할 수 있습니다.')
        question.answer = self.checked(AnswerSerializer)['answer']
        first = question.answered_at is None
        if first:
            question.answered_at = timezone.now()
        question.save(update_fields=['answer', 'answered_at'])
        if first:
            events.question_answered(question, request.user)
        return Response(self.get_serializer(question).data)

    @action(detail=False, permission_classes=[IsAuthenticated])
    def mine(self, request):
        return self.list(request)

    @action(detail=False, permission_classes=[IsAuthenticated])
    def received(self, request):
        return self.list(request)
