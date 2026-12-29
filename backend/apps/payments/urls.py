from django.urls import path

from .views import ConfirmView, PaymentView

app_name = 'payments'

urlpatterns = [
    path('', PaymentView.as_view(), name='prepare'),
    path('confirm/', ConfirmView.as_view(), name='confirm'),
]
