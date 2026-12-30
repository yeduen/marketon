from rest_framework import parsers, viewsets
from rest_framework.pagination import PageNumberPagination

from apps.products.permissions import IsAdminOrReadOnly

from .models import Event
from .serializers import EventDetailSerializer, EventSerializer


class EventPagination(PageNumberPagination):
    page_size = 20


class EventViewSet(viewsets.ModelViewSet):
    """이벤트. 읽기는 누구나, 쓰기는 관리자만"""
    permission_classes = [IsAdminOrReadOnly]
    pagination_class = EventPagination
    parser_classes = [parsers.MultiPartParser, parsers.JSONParser]
    http_method_names = ['get', 'post', 'patch', 'delete', 'head', 'options']

    def get_serializer_class(self):
        return EventSerializer if self.action == 'list' else EventDetailSerializer

    def get_queryset(self):
        return Event.objects.visible_to(self.request.user).ended_last().prefetch_related('body')
