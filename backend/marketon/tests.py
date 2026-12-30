"""실제 서버에서 쓰는 설정. 설정은 켜질 때 한 번 읽으므로 따로 실행해서 확인함"""
import json
import os
import subprocess
import sys

from django.conf import settings
from django.test import SimpleTestCase

SITE = {
    'FRONTEND_URL': 'https://market.example/',
    # 아무도 받지 않는 포트. 여기서는 연결하지 않음
    'DATABASE_URL': 'postgres://shop:p%40ss@127.0.0.1:1/market',
    'SECRET_KEY': 'only-for-this-test-0123456789-abcdefghijklmnopqrstuvwxyz',
}
SHOW = '''
import json
from django.conf import settings
print(json.dumps({name: getattr(settings, name, None) for name in %r}, default=str))
'''
REQUEST = '''
import django; django.setup()
from django.test import Client
client = Client(raise_request_exception=False, headers={'host': 'market.example', 'accept': 'text/html,*/*;q=0.8'})
for path in %r:
    answer = client.get(path, secure=True)
    print(answer.status_code, answer['Content-Type'])
'''


def run(*args, **env):
    clean = {name: value for name, value in os.environ.items() if name not in ('FRONTEND_URL', 'DATABASE_URL')}
    return subprocess.run(
        [sys.executable, '-X', 'utf8', *args], cwd=settings.BASE_DIR, capture_output=True, encoding='utf8',
        env={**clean, 'DJANGO_SETTINGS_MODULE': 'marketon.settings', **env})


class SettingsTests(SimpleTestCase):
    def read(self, *names, **env):
        result = run('-c', SHOW % (names,), **env)
        self.assertEqual(result.returncode, 0, result.stderr)
        return json.loads(result.stdout)

    def test_this_computer_needs_only_a_secret_key(self):
        shown = self.read('DEBUG', 'DATABASES', 'ALLOWED_HOSTS', 'GOOGLE_REDIRECT_URI', 'SESSION_COOKIE_SECURE',
                          SECRET_KEY='x', FRONTEND_URL='http://localhost:5173')
        self.assertEqual((shown['DEBUG'], shown['ALLOWED_HOSTS'], shown['SESSION_COOKIE_SECURE']), (True, [], False))
        self.assertEqual(shown['DATABASES']['default']['ENGINE'], 'django.db.backends.sqlite3')
        self.assertEqual(shown['GOOGLE_REDIRECT_URI'], 'http://localhost:5173/auth/google/callback')

    def test_the_site_address_decides_the_rest(self):
        shown = self.read('DEBUG', 'ALLOWED_HOSTS', 'CORS_ALLOWED_ORIGINS', 'KAKAO_REDIRECT_URI', 'GOOGLE_REDIRECT_URI',
                          'DATABASES', **SITE)
        self.assertEqual((shown['DEBUG'], shown['ALLOWED_HOSTS']), (False, ['market.example']))
        self.assertEqual(shown['CORS_ALLOWED_ORIGINS'], ['https://market.example'])
        self.assertEqual(shown['GOOGLE_REDIRECT_URI'], 'https://market.example/auth/google/callback')
        self.assertEqual(shown['KAKAO_REDIRECT_URI'], 'https://market.example/auth/kakao/callback')
        database = shown['DATABASES']['default']
        self.assertEqual((database['ENGINE'], database['NAME'], database['PASSWORD']),
                         ('django.db.backends.postgresql', 'market', 'p@ss'))

    def test_django_finds_nothing_unsafe(self):
        result = run('manage.py', 'check', '--deploy', '--fail-level', 'WARNING', **SITE)
        self.assertEqual(result.returncode, 0, result.stderr)

    def test_a_server_does_not_start_half_configured(self):
        for change, word in (({'FRONTEND_URL': 'http://market.example'}, 'https'), ({'DATABASE_URL': ''}, 'DATABASE_URL')):
            with self.subTest(change=change):
                result = run('manage.py', 'check', **{**SITE, **change})
                self.assertNotEqual(result.returncode, 0)
                self.assertRegex(result.stderr, f'ImproperlyConfigured: .*{word}.*[가-힣]')

    def test_tools_for_development_are_closed(self):
        result = run('-c', REQUEST % (['/api/upload/info/', '/admin/', '/admin/login/', '/api/orders/'],), **SITE)
        self.assertEqual([line.split(';')[0] for line in result.stdout.splitlines()],
                         ['404 text/html'] * 3 + ['401 application/json'])

    def test_errors_are_written_down(self):
        result = run('-c', REQUEST % (['/api/events/'],), **SITE)
        self.assertTrue(result.stdout.startswith('500'), result.stdout)
        self.assertIn('Internal Server Error: /api/events/', result.stderr)
        self.assertIn('OperationalError', result.stderr)
