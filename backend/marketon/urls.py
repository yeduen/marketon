"""
URL configuration for marketon project.

The `urlpatterns` list routes URLs to views. For more information please see:
    https://docs.djangoproject.com/en/5.2/topics/http/urls/
Examples:
Function views
    1. Add an import:  from my_app import views
    2. Add a URL to urlpatterns:  path('', views.home, name='home')
Class-based views
    1. Add an import:  from other_app.views import Home
    2. Add a URL to urlpatterns:  path('', Home.as_view(), name='home')
Including another URLconf
    1. Import the include() function: from django.urls import include, path
    2. Add a URL to urlpatterns:  path('blog/', include('blog.urls'))
"""
from django.contrib import admin
from django.urls import path, include
from django.conf import settings
from django.conf.urls.static import static

urlpatterns = [
    path('api/auth/', include('apps.users.urls')),
    path('api/products/', include('apps.products.urls')),
    path('api/categories/', include('apps.products.category_urls')),
    path('api/orders/<int:order_id>/refund/', include('apps.refunds.urls')),
    path('api/orders/', include('apps.orders.urls')),
    path('api/payments/', include('apps.payments.urls')),
    path('api/settlements/', include('apps.settlements.urls')),
    path('api/notifications/', include('apps.notifications.urls')),
    path('api/support/', include('apps.support.urls')),
    path('api/reviews/', include('apps.reviews.urls')),
    path('api/questions/', include('apps.questions.urls')),
    path('api/wishes/', include('apps.wishes.urls')),
    path('api/stories/', include('apps.stories.urls')),
    path('api/events/', include('apps.events.urls')),
    path('api/carts/', include('apps.carts.urls')),
    path('api/addresses/', include('apps.addresses.urls')),
]

# 개발할 때만 쓰는 화면. 실제 서버에서는 닫음.
# admin/은 마켓온의 관리자 페이지와 주소가 겹치고, upload/는 회원이면 아무 파일이나 올릴 수 있음
if settings.IS_LOCAL:
    urlpatterns += [
        path('admin/', admin.site.urls),
        path('api/upload/', include('apps.upload.urls')),
    ]

# Serve media files in development
if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
    urlpatterns += static(settings.STATIC_URL, document_root=settings.STATIC_ROOT)
