from rest_framework import parsers, viewsets
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import SAFE_METHODS, BasePermission, IsAuthenticatedOrReadOnly

from .models import Story
from .serializers import StoryDetailSerializer, StorySerializer


class StoryPagination(PageNumberPagination):
    page_size = 20


class StoryPermission(BasePermission):
    """읽기는 누구나, 쓰기는 판매자와 관리자, 고치기는 쓴 사람만, 지우기는 쓴 사람과 관리자"""
    message = '이야기를 쓴 판매자만 바꿀 수 있습니다.'

    def has_permission(self, request, view):
        if view.action != 'create' or request.user.is_staff or request.user.is_seller:
            return True
        self.message = '입점한 판매자와 관리자만 이야기를 쓸 수 있습니다.'
        return False

    def has_object_permission(self, request, view, story):
        return (request.method in SAFE_METHODS or story.seller_id == request.user.id
                or (view.action == 'destroy' and request.user.is_staff))


class StoryViewSet(viewsets.ModelViewSet):
    """농부스토리. ?seller=는 한 판매자의 것만, ?mine=true는 내가 쓴 것만"""
    permission_classes = [IsAuthenticatedOrReadOnly, StoryPermission]
    pagination_class = StoryPagination
    parser_classes = [parsers.MultiPartParser, parsers.JSONParser]
    http_method_names = ['get', 'post', 'patch', 'delete', 'head', 'options']

    def get_serializer_class(self):
        return StorySerializer if self.action == 'list' else StoryDetailSerializer

    def perform_create(self, serializer):
        serializer.save(seller=self.request.user)

    def get_queryset(self):
        stories = Story.objects.public().select_related('seller').prefetch_related('body')
        if self.request.query_params.get('mine') == 'true':
            stories = stories.filter(seller=self.request.user.id)
        seller = self.request.query_params.get('seller')
        if seller:
            stories = stories.filter(seller=seller) if seller.isdecimal() else stories.none()
        return stories
