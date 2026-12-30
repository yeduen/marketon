from django.db import IntegrityError, transaction
from django.db.models import Q
from django.utils import timezone, translation
from rest_framework import mixins, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import IsAuthenticated, IsAuthenticatedOrReadOnly
from rest_framework.response import Response

from apps.notifications import events

from .models import Review, ReviewPhoto, writable_items
from .serializers import (
    ReplySerializer, ReviewCreateSerializer, ReviewEditSerializer, ReviewSerializer, WritableItemSerializer,
)


class ReviewPagination(PageNumberPagination):
    page_size = 20


class ReviewViewSet(mixins.ListModelMixin, viewsets.GenericViewSet):
    """
    후기. 목록(?product=)은 누구나, 쓰기는 배송받은 구매자만.
    고치기는 쓴 사람, 지우기는 쓴 사람과 관리자, 답글은 그 상품의 판매자만
    """
    serializer_class = ReviewSerializer
    permission_classes = [IsAuthenticatedOrReadOnly]
    pagination_class = ReviewPagination

    def get_queryset(self):
        user = self.request.user
        reviews = Review.objects.select_related('user', 'product', 'order_item').prefetch_related('photos')
        if self.action == 'mine':
            return reviews.filter(user=user)
        if self.action == 'received':
            if self.request.query_params.get('waiting') == 'true':
                reviews = reviews.filter(replied_at=None)
            return reviews if user.is_staff else reviews.filter(product__created_by=user)
        if self.action == 'list':
            product = self.request.query_params.get('product', '')
            if not product.isdecimal():
                return reviews.none()
            reviews = reviews.filter(product=product)
            # 숨긴 상품은 등록한 사람과 관리자에게만 보임
            return reviews if user.is_staff else reviews.filter(
                Q(product__is_active=True) | Q(product__created_by=user.id))
        return reviews

    def checked(self, serializer_class):
        serializer = serializer_class(data=self.request.data, context=self.get_serializer_context())
        with translation.override('ko'):
            serializer.is_valid(raise_exception=True)
        return serializer.validated_data

    def create(self, request):
        data = self.checked(ReviewCreateSerializer)
        photos, item = data.pop('photos'), data['order_item']
        try:
            with transaction.atomic():
                review = Review.objects.create(user=request.user, product=item.product, **data)
                for photo in photos:
                    ReviewPhoto.objects.create(review=review, image=photo)
        except IntegrityError:
            # 거의 동시에 두 번 보냄
            raise ValidationError({'order_item': ['이미 후기를 썼습니다.']})
        events.review_written(review)
        return Response(self.get_serializer(review).data, status=201)

    def partial_update(self, request, pk=None):
        review = self.get_object()
        if review.user != request.user:
            raise PermissionDenied('내가 쓴 후기만 고칠 수 있습니다.')
        data = self.checked(ReviewEditSerializer)
        review.rating, review.body = data['rating'], data['body']
        review.save(update_fields=['rating', 'body'])
        return Response(self.get_serializer(review).data)

    def destroy(self, request, pk=None):
        review = self.get_object()
        if review.user != request.user and not request.user.is_staff:
            raise PermissionDenied('후기를 쓴 사람과 관리자만 지울 수 있습니다.')
        review.delete()
        events.review_removed(review, request.user)
        return Response(status=204)

    @action(detail=True, methods=['post'])
    def reply(self, request, pk=None):
        review = self.get_object()
        if review.product.created_by_id != request.user.id:
            raise PermissionDenied('상품을 등록한 판매자만 답글을 달 수 있습니다.')
        review.reply = self.checked(ReplySerializer)['reply']
        first = review.replied_at is None
        if first:
            review.replied_at = timezone.now()
        review.save(update_fields=['reply', 'replied_at'])
        if first:
            events.review_replied(review, request.user)
        return Response(self.get_serializer(review).data)

    @action(detail=False, permission_classes=[IsAuthenticated])
    def mine(self, request):
        return self.list(request)

    @action(detail=False, permission_classes=[IsAuthenticated])
    def received(self, request):
        """내 상품에 달린 후기 (관리자는 전체)"""
        return self.list(request)

    @action(detail=False, permission_classes=[IsAuthenticated])
    def writable(self, request):
        """아직 후기를 쓰지 않은 산 상품"""
        page = self.paginate_queryset(writable_items(request.user).select_related('order').order_by('-id'))
        return self.get_paginated_response(WritableItemSerializer(page, many=True).data)
