from rest_framework import generics
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .serializers import NotificationSerializer, ReadSerializer


class NotificationPagination(PageNumberPagination):
    page_size = 20


class NotificationListView(generics.ListAPIView):
    """나에게 온 알림. 최근 것부터"""
    serializer_class = NotificationSerializer
    permission_classes = [IsAuthenticated]
    pagination_class = NotificationPagination

    def get_queryset(self):
        return self.request.user.notifications.all()


class UnreadView(APIView):
    """메뉴의 종 버튼에 보여줄, 읽지 않은 알림 수"""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response({'unread': request.user.notifications.filter(is_read=False).count()})


class ReadView(UnreadView):
    """알림 하나 또는 전부를 읽은 것으로 표시하고, 남은 수를 돌려줌"""
    http_method_names = ['post', 'options']

    def post(self, request):
        serializer = ReadSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        # validated_data는 {}이거나 {'id': 번호}
        request.user.notifications.filter(is_read=False, **serializer.validated_data).update(is_read=True)
        return self.get(request)
