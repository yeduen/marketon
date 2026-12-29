from django.contrib.auth import get_user_model
from django.shortcuts import get_object_or_404
from django.utils import translation
from rest_framework import status
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAdminUser
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.orders.models import Order
from apps.users.views import IsSellerOrAdmin

from . import rules
from .models import PayoutAccount, Settlement
from .serializers import (
    AccountSerializer, FullAccountSerializer, HoldSerializer, PayOutSerializer, SettlementSerializer)
from .services import add_up, group_by_stage, pay_out, payable_date, stage_of, unsettled_orders, usable_account

# 화면에 보여줄 지난 정산 수
RECENT = 30


class SettlementView(APIView):
    """GET은 판매자 자신의 정산 현황, POST는 관리자가 판매자에게 보낸 것을 기록함"""

    def get_permissions(self):
        return [IsAdminUser() if self.request.method == 'POST' else IsSellerOrAdmin()]

    def get(self, request):
        groups = group_by_stage(unsettled_orders().filter(seller=request.user))
        account = usable_account(request.user)
        return Response({
            'commission_percent': rules.COMMISSION_PERCENT,
            'confirm_days': rules.CONFIRM_BUSINESS_DAYS,
            'stages': {stage: add_up(orders) for stage, orders in groups.items()},
            'account': AccountSerializer(account).data if account else None,
            'paid': SettlementSerializer(
                Settlement.objects.filter(seller=request.user).select_related('seller')[:RECENT], many=True).data,
        })

    def post(self, request):
        serializer = PayOutSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        seller = get_object_or_404(get_user_model(), pk=serializer.validated_data['seller'])
        settlement = pay_out(seller, serializer.validated_data['amount'], request.user)
        return Response(SettlementSerializer(settlement).data, status=status.HTTP_201_CREATED)


class AccountView(APIView):
    """판매자가 정산금을 받을 계좌를 등록하거나 바꿈"""
    permission_classes = [IsSellerOrAdmin]

    def put(self, request):
        account = PayoutAccount.objects.filter(seller=request.user).first() or PayoutAccount(seller=request.user)
        serializer = AccountSerializer(account, data=request.data)
        with translation.override('ko'):
            serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class DueView(APIView):
    """관리자가 보는 판매자별 보낼 돈과 최근에 보낸 내역"""
    permission_classes = [IsAdminUser]

    def get(self, request):
        by_seller = {}
        delivered = unsettled_orders().filter(status=Order.Status.DELIVERED).exclude(seller=None)
        for order in delivered.select_related('seller'):
            by_seller.setdefault(order.seller, []).append(order)
        sellers = []
        for seller, orders in by_seller.items():
            account = usable_account(seller)
            sellers.append({
                'id': seller.pk,
                'username': seller.username,
                'account': FullAccountSerializer(account).data if account else None,
                'ready': add_up(group_by_stage(orders)['ready']),
                'orders': [{
                    'id': order.pk, 'order_number': order.order_number, 'state': stage_of(order),
                    'refund_open': order.refund_open, 'refund_amount': order.refund_amount,
                    'amount': add_up([order])['amount'], 'payable_on': payable_date(order),
                } for order in orders],
            })
        return Response({
            'commission_percent': rules.COMMISSION_PERCENT,
            'sellers': sellers,
            'paid': SettlementSerializer(Settlement.objects.select_related('seller')[:RECENT], many=True).data,
        })


class HoldView(APIView):
    """문제가 접수된 주문의 정산을 멈추거나 다시 풂"""
    permission_classes = [IsAdminUser]

    def post(self, request):
        serializer = HoldSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        held = serializer.validated_data['held']
        if not unsettled_orders().filter(
                pk=serializer.validated_data['order'], status=Order.Status.DELIVERED).update(payout_held=held):
            raise ValidationError({'detail': '배송이 끝났고 아직 정산하지 않은 주문만 보류할 수 있습니다.'})
        return Response({'held': held})
