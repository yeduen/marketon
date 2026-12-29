from django.urls import path
from . import views

app_name = 'carts'

urlpatterns = [
    path('', views.CartView.as_view(), name='cart'),
    path('items/', views.CartItemListView.as_view(), name='item_list'),
    path('items/<int:pk>/', views.CartItemView.as_view(), name='item_detail'),
]
