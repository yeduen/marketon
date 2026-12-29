"""정산 규칙. 사업계획서의 '구조 A'(결제 수수료를 포함해 10%)와 '배송 완료 후 3영업일 구매 확정'을 따름"""
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

SEOUL = ZoneInfo('Asia/Seoul')
COMMISSION_PERCENT = 10
CONFIRM_BUSINESS_DAYS = 3


def today():
    return datetime.now(SEOUL).date()


def commission_for(items_price):
    """중개 수수료. 배송비에는 붙이지 않고, 1원 미만은 판매자에게 유리하게 버림"""
    return int(items_price * COMMISSION_PERCENT // 100)


def payable_on(delivered):
    """배송이 끝난 날부터 정산할 수 있게 되는 날. 주말은 세지 않지만 공휴일은 영업일로 셈"""
    day, left = delivered, CONFIRM_BUSINESS_DAYS
    while left:
        day += timedelta(days=1)
        if day.weekday() < 5:
            left -= 1
    return day
