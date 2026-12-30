"""인증 문자 보내기.

설정 SMS_SENDER에 적힌 함수가 보냄. 실제 서버에서는 aligo_sender를 씀.
다른 업체로 바꾸려면 `def send(phone, text)` 모양의 함수를 만들고 SMS_SENDER에 그 경로를 적으면 됨.
"""
import re

import requests
from django.conf import settings
from django.utils.module_loading import import_string

CONSOLE_SENDER = 'apps.users.sms.console_sender'
ALIGO_URL = 'https://apis.aligo.in/send/'


class SmsError(Exception):
    """문자를 보내지 못함. 서버 기록에 남으므로 전화번호, 문자 내용, 키를 담지 않음"""


def console_sender(phone, text):
    """개발용. 문자를 보내지 않고 백엔드 터미널에 출력함"""
    print(f'[개발용 문자] {phone}: {text}', flush=True)


def aligo_sender(phone, text, test=False):
    """
    알리고로 문자를 보냄 (user-guide.aligo.in/api/api/send). 알리고가 접수하지 않으면 SmsError.
    test=True이면 키, 서버 IP, 발신번호만 확인하고 문자는 보내지 않음
    """
    for name in ('ALIGO_API_KEY', 'ALIGO_USER_ID', 'ALIGO_SENDER'):
        if not getattr(settings, name):
            raise SmsError(f'{name} 설정이 비어 있음')
    data = {
        'key': settings.ALIGO_API_KEY, 'user_id': settings.ALIGO_USER_ID,
        'sender': settings.ALIGO_SENDER.replace('-', ''), 'receiver': phone, 'msg': text,
    }
    if test:
        data['testmode_yn'] = 'Y'
    try:
        answer = requests.post(ALIGO_URL, data=data, timeout=10).json()
    except (requests.RequestException, ValueError) as error:
        # from None: 원래 오류에는 보낸 내용이 들어 있을 수 있어 기록에 남기지 않음
        raise SmsError(f'알리고에 연결하지 못함: {type(error).__name__}') from None
    if not isinstance(answer, dict):
        raise SmsError('알리고의 답을 읽을 수 없음')
    # result_code는 요청을 받았는지, success_cnt는 접수된 문자 수를 뜻함
    if str(answer.get('result_code')) != '1' or str(answer.get('success_cnt')) != '1':
        # 이유에 키나 전화번호가 섞여 있어도 기록에 남지 않게 가림
        reason = re.sub(r'\d', '*', str(answer.get('message', '')).replace(settings.ALIGO_API_KEY, '(키)'))
        raise SmsError(f"알리고가 접수하지 않음 (결과 코드 {answer.get('result_code')}): {reason}")


def is_test_mode():
    return settings.DEBUG and settings.SMS_SENDER == CONSOLE_SENDER


def is_available():
    # 실제 서비스에서 문자 없이 인증을 통과하는 일이 없도록, 개발용 발송은 DEBUG일 때만 허용
    return bool(settings.SMS_SENDER) and (settings.SMS_SENDER != CONSOLE_SENDER or settings.DEBUG)


def send_sms(phone, text):
    import_string(settings.SMS_SENDER)(phone, text)
