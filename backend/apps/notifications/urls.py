from django.urls import path

from . import views

app_name = 'notifications'

urlpatterns = [
    path('', views.NotificationListView.as_view(), name='list'),
    path('unread/', views.UnreadView.as_view(), name='unread'),
    path('read/', views.ReadView.as_view(), name='read'),
]
