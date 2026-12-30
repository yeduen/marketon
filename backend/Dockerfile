FROM python:3.12-slim

ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1
WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .
# 관리자 권한 없이 실행하고, 사진 폴더에만 쓸 수 있게 함
RUN useradd --system marketon && mkdir -p media private_media && chown marketon media private_media
USER marketon

# 켤 때마다 데이터베이스 모양을 최신으로 맞춤. 사진을 여러 장 올리면 오래 걸리므로 3분까지 기다림
CMD ["sh", "-c", "python manage.py migrate --noinput && python manage.py createcachetable && exec gunicorn marketon.wsgi --bind 0.0.0.0:8000 --workers 2 --threads 4 --timeout 180"]
