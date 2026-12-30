from django.shortcuts import get_object_or_404
from django.utils import timezone, translation
from rest_framework import generics
from rest_framework.exceptions import ValidationError
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import IsAdminUser, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.notifications import events

from .models import MAX_WAITING, Inquiry
from .serializers import AdminInquirySerializer, AnswerSerializer, InquirySerializer


class InquiryPagination(PageNumberPagination):
    page_size = 20


class MyInquiriesView(generics.ListCreateAPIView):
    """내가 남긴 문의. 최근 것부터"""
    serializer_class = InquirySerializer
    permission_classes = [IsAuthenticated]
    pagination_class = InquiryPagination

    def get_queryset(self):
        return self.request.user.inquiries.select_related('order')

    def create(self, request, *args, **kwargs):
        with translation.override('ko'):
            return super().create(request, *args, **kwargs)

    def perform_create(self, serializer):
        if self.request.user.inquiries.filter(answered_at=None).count() >= MAX_WAITING:
            raise ValidationError({'detail': f'답변을 기다리는 문의가 {MAX_WAITING}개 있습니다. 답변을 받은 뒤 다시 남겨주세요.'})
        events.inquiry_asked(serializer.save(user=self.request.user))


class AllInquiriesView(generics.ListAPIView):
    """관리자가 보는 문의. 기다리는 것은 오래된 것부터, ?answered=true면 답변한 것을 최근 것부터"""
    serializer_class = AdminInquirySerializer
    permission_classes = [IsAdminUser]
    pagination_class = InquiryPagination

    def get_queryset(self):
        inquiries = Inquiry.objects.select_related('user', 'order')
        if self.request.query_params.get('answered') == 'true':
            return inquiries.exclude(answered_at=None).order_by('-answered_at', '-id')
        return inquiries.filter(answered_at=None).order_by('id')


class AnswerView(APIView):
    """관리자가 답변하거나, 답변을 고침"""
    permission_classes = [IsAdminUser]

    def post(self, request, pk):
        inquiry = get_object_or_404(Inquiry.objects.select_related('user', 'order'), pk=pk)
        serializer = AnswerSerializer(data=request.data)
        with translation.override('ko'):
            serializer.is_valid(raise_exception=True)
        inquiry.answer = serializer.validated_data['answer']
        inquiry.answered_at = inquiry.answered_at or timezone.now()
        inquiry.save(update_fields=['answer', 'answered_at'])
        events.inquiry_answered(inquiry, request.user)
        return Response(AdminInquirySerializer(inquiry, context={'request': request}).data)
