from django.urls import path

from .views import AllInquiriesView, AnswerView, MyInquiriesView

app_name = 'support'

urlpatterns = [
    path('inquiries/', MyInquiriesView.as_view(), name='mine'),
    path('inquiries/all/', AllInquiriesView.as_view(), name='all'),
    path('inquiries/<int:pk>/answer/', AnswerView.as_view(), name='answer'),
]
