from django.urls import path

from .views import WishIdsView, WishListView, WishView

app_name = 'wishes'

urlpatterns = [
    path('', WishListView.as_view(), name='list'),
    path('ids/', WishIdsView.as_view(), name='ids'),
    path('<int:product_id>/', WishView.as_view(), name='detail'),
]
