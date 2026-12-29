from django.urls import path

from . import views

app_name = 'refunds'

urlpatterns = [
    path('', views.RequestView.as_view(), name='request'),
    path('approve/', views.ApproveView.as_view(), name='approve'),
    path('reject/', views.RejectView.as_view(), name='reject'),
    path('object/', views.ObjectView.as_view(), name='object'),
    path('photos/<int:photo_id>/', views.PhotoView.as_view(), name='photo'),
]
