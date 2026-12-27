from django.urls import path
from . import phone, views

app_name = 'users'

urlpatterns = [
    path('login/', views.LoginView.as_view(), name='login'),
    path('register/', views.RegisterView.as_view(), name='register'),
    path('phone/send/', phone.SendPhoneCodeView.as_view(), name='phone_send'),
    path('phone/verify/', phone.VerifyPhoneCodeView.as_view(), name='phone_verify'),
    path('profile/', views.ProfileView.as_view(), name='profile'),
    path('users/', views.MemberListView.as_view(), name='member_list'),
    path('users/<int:pk>/', views.MemberDetailView.as_view(), name='member_detail'),
    path('token/refresh/', views.TokenRefreshView.as_view(), name='token_refresh'),
]
