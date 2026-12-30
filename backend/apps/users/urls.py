from django.urls import path
from . import google, kakao, password_reset, phone, shop, views, withdrawal

app_name = 'users'

urlpatterns = [
    path('login/', views.LoginView.as_view(), name='login'),
    path('register/', views.RegisterView.as_view(), name='register'),
    path('google/', google.GoogleLoginView.as_view(), name='google_login'),
    path('google/register/', google.GoogleRegisterView.as_view(), name='google_register'),
    path('kakao/', kakao.KakaoLoginView.as_view(), name='kakao_login'),
    path('kakao/register/', kakao.KakaoRegisterView.as_view(), name='kakao_register'),
    path('phone/send/', phone.SendPhoneCodeView.as_view(), name='phone_send'),
    path('phone/verify/', phone.VerifyPhoneCodeView.as_view(), name='phone_verify'),
    path('profile/', views.ProfileView.as_view(), name='profile'),
    path('consents/', views.ConsentView.as_view(), name='consents'),
    path('password/', views.PasswordView.as_view(), name='password'),
    path('password/reset/', password_reset.PasswordResetView.as_view(), name='password_reset'),
    path('password/reset/confirm/', password_reset.PasswordResetConfirmView.as_view(), name='password_reset_confirm'),
    path('shipping/', views.ShippingView.as_view(), name='shipping'),
    path('shop/', shop.ShopView.as_view(), name='shop'),
    path('sellers/<int:pk>/', shop.SellerView.as_view(), name='seller'),
    path('withdrawal/', withdrawal.WithdrawalView.as_view(), name='withdrawal'),
    path('withdrawal/code/', withdrawal.WithdrawalCodeView.as_view(), name='withdrawal_code'),
    path('users/', views.MemberListView.as_view(), name='member_list'),
    path('users/<int:pk>/', views.MemberDetailView.as_view(), name='member_detail'),
    path('token/refresh/', views.TokenRefreshView.as_view(), name='token_refresh'),
]
