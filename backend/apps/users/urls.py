from django.urls import path
from . import views

app_name = 'users'

urlpatterns = [
    path('login/', views.LoginView.as_view(), name='login'),
    path('register/', views.RegisterView.as_view(), name='register'),
    path('profile/', views.ProfileView.as_view(), name='profile'),
    path('users/', views.MemberListView.as_view(), name='member_list'),
    path('users/<int:pk>/', views.MemberDetailView.as_view(), name='member_detail'),
    path('token/refresh/', views.TokenRefreshView.as_view(), name='token_refresh'),
]
