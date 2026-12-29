from django.http import FileResponse
from django.shortcuts import get_object_or_404
from django.utils import translation
from rest_framework import status
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.orders.models import Order
from apps.orders.serializers import OrderSerializer

from . import services
from .models import RefundPhoto
from .serializers import ApproveSerializer, ObjectSerializer, RefundCreateSerializer, RejectSerializer


class RefundView(APIView):
    """주문 하나의 환불. 응답은 모두 바뀐 주문임"""
    permission_classes = [IsAuthenticated]

    def get_order(self, order_id):
        return get_object_or_404(Order.objects.visible_to(self.request.user), pk=order_id)

    def read(self, serializer_class):
        serializer = serializer_class(data=self.request.data)
        with translation.override('ko'):
            serializer.is_valid(raise_exception=True)
        return serializer.validated_data

    def respond(self, order_id, code=status.HTTP_200_OK):
        return Response(OrderSerializer(self.get_order(order_id), context={'request': self.request}).data, status=code)


class RequestView(RefundView):
    """산 사람이 신청함"""
    def post(self, request, order_id):
        order = self.get_order(order_id)
        if order.buyer_id != request.user.id:
            raise PermissionDenied('산 사람만 환불을 신청할 수 있습니다.')
        if not order.can_request_refund_by(request.user):
            raise ValidationError({'detail': f'지금은 환불을 신청할 수 없습니다. ({order.get_status_display()})'})
        services.request_refund(order, **self.read(RefundCreateSerializer))
        return self.respond(order_id, status.HTTP_201_CREATED)


class ApproveView(RefundView):
    """판매자나 관리자가 전액 또는 일부를 돌려줌"""
    def post(self, request, order_id):
        order = self.get_order(order_id)
        if not order.is_handled_by(request.user):
            raise PermissionDenied('판매자와 관리자만 승인할 수 있습니다.')
        services.approve(order, request.user, self.read(ApproveSerializer)['amount'])
        return self.respond(order_id)


class RejectView(RefundView):
    def post(self, request, order_id):
        order = self.get_order(order_id)
        if not request.user.is_staff:
            raise PermissionDenied('관리자만 거절할 수 있습니다.')
        services.reject(order, request.user, self.read(RejectSerializer)['reason'])
        return self.respond(order_id)


class ObjectView(RefundView):
    """판매자가 반대 의견을 남김. 결정은 관리자가 함"""
    def post(self, request, order_id):
        order = self.get_order(order_id)
        if not order.is_handled_by(request.user):
            raise PermissionDenied('판매자와 관리자만 의견을 남길 수 있습니다.')
        services.object_to(order, request.user, self.read(ObjectSerializer)['opinion'])
        return self.respond(order_id)


class PhotoView(RefundView):
    def get(self, request, order_id, photo_id):
        photo = get_object_or_404(RefundPhoto, pk=photo_id, request__order=self.get_order(order_id))
        return FileResponse(photo.image.open('rb'), content_type='image/jpeg', headers={
            'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff'})
