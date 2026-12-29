from django.urls import path

from .views import AccountView, DueView, HoldView, SettlementView

app_name = 'settlements'

urlpatterns = [
    path('', SettlementView.as_view(), name='mine'),
    path('account/', AccountView.as_view(), name='account'),
    path('due/', DueView.as_view(), name='due'),
    path('hold/', HoldView.as_view(), name='hold'),
]
