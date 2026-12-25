# MarketOn Project

## 프로젝트 구조
```
marketon/
├── backend/          # Django 백엔드 (Python 3.12)
├── frontend/         # React 프론트엔드 (Ionic + Vite + Capacitor)
└── README.md
```

## 기술 스택
- **백엔드**: Django 5.x + Python 3.12 + PostgreSQL
- **프론트엔드**: React + TypeScript + Ionic + Vite
- **모바일**: Capacitor (Android/iOS)
- **환경**: Windows + PowerShell

## 설치 및 실행

### 백엔드 실행
```powershell
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
# 처음 한 번: 아래 "환경변수 설정"에 따라 backend/.env 생성
python manage.py migrate
python manage.py runserver 0.0.0.0:8000
```

샘플 상품 11개를 넣으려면 관리자 계정을 만든 뒤 실행합니다. 이미 있는 상품은 건드리지 않습니다.
```powershell
python manage.py createsuperuser
python manage.py seed_sample_products
```

### 프론트엔드 실행
```powershell
cd frontend
npm install
npm run dev
```

## 환경변수 설정

### 백엔드 (.env)
`backend/.env.example`을 `backend/.env`로 복사하고 `SECRET_KEY`를 채웁니다. 값이 없으면 서버가 실행되지 않습니다.
```powershell
cd backend
Copy-Item .env.example .env
python -c "import secrets; print(secrets.token_urlsafe(50))"
```
출력된 키를 `.env`의 `SECRET_KEY=` 뒤에 붙여 넣고 UTF-8로 저장합니다. `.env`는 커밋하지 않습니다.
배포 환경에서는 별도의 키를 만들어 환경변수로 설정합니다.

### 프론트엔드 (.env)
```
VITE_API_BASE_URL=http://localhost:8000/api/
```

## API Base URL
- 개발 환경: `http://localhost:8000/api/`

## 주의사항
- Windows PowerShell 환경에서 실행
- 프론트엔드 스크립트 연결 시 `&&` 사용 금지
- 백엔드와 프론트엔드는 분리된 디렉토리로 관리
