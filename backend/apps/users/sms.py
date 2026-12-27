"""인증 문자 보내기.

실제 문자를 보내려면 문자 발송 업체의 API를 부르는 함수 `def send(phone, text)`를 만들고
backend/.env 의 SMS_SENDER 에 그 경로(예: apps.users.sms.my_sender)를 적으면 됨.
"""
from django.conf import settings
from django.utils.module_loading import import_string

CONSOLE_SENDER = 'apps.users.sms.console_sender'


def console_sender(phone, text):
    """개발용. 문자를 보내지 않고 백엔드 터미널에 출력함"""
    print(f'[개발용 문자] {phone}: {text}', flush=True)


def is_test_mode():
    return settings.DEBUG and settings.SMS_SENDER == CONSOLE_SENDER


def is_available():
    # 실제 서비스에서 문자 없이 인증을 통과하는 일이 없도록, 개발용 발송은 DEBUG일 때만 허용
    return bool(settings.SMS_SENDER) and (settings.SMS_SENDER != CONSOLE_SENDER or settings.DEBUG)


def send_sms(phone, text):
    import_string(settings.SMS_SENDER)(phone, text)
