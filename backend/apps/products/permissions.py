from rest_framework.permissions import SAFE_METHODS, BasePermission


class IsAdminOrReadOnly(BasePermission):
    """조회는 누구나, 변경은 관리자(is_staff)만"""
    message = '관리자만 변경할 수 있습니다.'

    def has_permission(self, request, view):
        return request.method in SAFE_METHODS or request.user.is_staff


class CanCreateProduct(BasePermission):
    """상품 등록은 입점 판매자(is_seller)와 관리자(is_staff)만"""
    message = '입점한 판매자와 관리자만 상품을 등록할 수 있습니다.'

    def has_permission(self, request, view):
        return view.action != 'create' or request.user.is_staff or request.user.is_seller


class IsOwnerOrAdminOrReadOnly(BasePermission):
    """조회는 누구나, 수정·삭제는 상품을 등록한 사람과 관리자(is_staff)만"""
    message = '상품을 등록한 사람과 관리자만 수정하거나 삭제할 수 있습니다.'

    def has_object_permission(self, request, view, obj):
        return (
            request.method in SAFE_METHODS
            or request.user.is_staff
            or obj.created_by_id == request.user.id
        )
