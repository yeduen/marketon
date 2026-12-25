import io
import shutil
import tempfile

from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from PIL import Image
from rest_framework.test import APITestCase

from .models import UploadedFile, UploadedImage

UPLOAD_URL = '/api/upload/'
ADMIN_ONLY_URLS = [f'{UPLOAD_URL}{name}/' for name in ('files', 'images', 'info')]


class UploadPermissionTests(APITestCase):
    def setUp(self):
        media_root = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, media_root, ignore_errors=True)
        media_settings = self.settings(MEDIA_ROOT=media_root)
        media_settings.enable()
        self.addCleanup(media_settings.disable)

    def log_in(self, **extra):
        user = get_user_model().objects.create_user(
            username='member', email='member@example.com', password='test-pass-123', **extra)
        self.client.force_authenticate(user)
        return user

    def upload_file(self):
        file = SimpleUploadedFile('note.txt', b'hello', 'text/plain')
        return self.client.post(f'{UPLOAD_URL}file/', {'file': file}, format='multipart')

    def upload_image(self):
        content = io.BytesIO()
        Image.new('RGB', (4, 3)).save(content, 'PNG')
        image = SimpleUploadedFile('a.png', content.getvalue(), 'image/png')
        return self.client.post(f'{UPLOAD_URL}image/', {'image': image}, format='multipart')

    def test_anonymous_user_cannot_upload(self):
        self.assertEqual(self.upload_file().status_code, 401)
        self.assertEqual(self.upload_image().status_code, 401)
        self.assertFalse(UploadedFile.objects.exists())
        self.assertFalse(UploadedImage.objects.exists())

    def test_logged_in_user_can_upload(self):
        user = self.log_in()

        self.assertEqual(self.upload_file().status_code, 201)
        self.assertEqual(self.upload_image().status_code, 201)
        self.assertEqual(UploadedFile.objects.get().uploaded_by, user)
        self.assertEqual(UploadedImage.objects.get().uploaded_by, user)

    def test_anonymous_user_cannot_see_lists_or_server_info(self):
        for url in ADMIN_ONLY_URLS:
            with self.subTest(url=url):
                self.assertEqual(self.client.get(url).status_code, 401)

    def test_logged_in_user_cannot_see_lists_or_server_info(self):
        self.log_in()

        for url in ADMIN_ONLY_URLS:
            with self.subTest(url=url):
                self.assertEqual(self.client.get(url).status_code, 403)

    def test_admin_can_see_lists_and_server_info(self):
        self.log_in(is_staff=True)
        self.upload_file()

        for url in ADMIN_ONLY_URLS:
            with self.subTest(url=url):
                self.assertEqual(self.client.get(url).status_code, 200)
        self.assertEqual(self.client.get(ADMIN_ONLY_URLS[0]).data['count'], 1)
