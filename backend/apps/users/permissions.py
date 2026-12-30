from rest_framework.permissions import BasePermission


class IsSellerOrAdmin(BasePermission):
    message = '입점한 판매자와 관리자만 쓸 수 있습니다.'

    def has_permission(self, request, view):
        user = request.user
        return user.is_authenticated and (user.is_seller or user.is_staff)
