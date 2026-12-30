# MarketOn Project

## 프로젝트 구조
```
marketon/
├── backend/          # Django 백엔드 (Python 3.12)
├── frontend/         # React 프론트엔드 (Ionic + Vite + Capacitor)
└── README.md
```

## 기술 스택
- **백엔드**: Django 5.x + Python 3.12 (개발은 SQLite, 실제 서버는 PostgreSQL)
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
실제 서버의 설정은 아래 "실제 서버에 올리기"를 따릅니다.

### 프론트엔드 (.env)
```
VITE_API_BASE_URL=http://localhost:8000/api/
```

## 실제 서버에 올리기
도커가 깔린 리눅스 서버 한 대와 인터넷 주소(도메인)가 필요합니다. 도메인이 서버의 IP를 가리키게 하고, 서버의 80번과 443번 포트를 열어 둡니다.

```bash
git clone https://github.com/yeduen/marketon.git
cd marketon
cp .env.example .env      # 값을 채움. 설명은 파일 안에 있음
docker compose up -d --build
docker compose exec backend python manage.py createsuperuser   # 첫 관리자
```

- `FRONTEND_URL`이 `localhost`가 아니면 실제 서버로 보고 개발용 기능(오류 상세 화면, 문자 없는 휴대폰 인증, `/admin/`, `/test`)을 모두 끕니다. `https` 주소나 `DATABASE_URL`이 없으면 켜지지 않습니다.
- 회원가입을 받으려면 아래 '인증 문자 준비하기'를 먼저 마쳐야 합니다.
- https 인증서는 Caddy가 스스로 받고 갱신합니다.
- 회사 정보(`frontend/src/legal/company.ts`)는 화면에 들어가므로, 채운 뒤에 `--build`로 다시 켜야 보입니다.
- 새 코드 적용: `git pull` 뒤 `docker compose up -d --build`. 데이터베이스 모양은 켜질 때 저절로 맞춰집니다.
- 오류 보기: `docker compose logs --tail 100 backend`

**백업**: 주문과 회원 정보, 사진은 서버의 도커 볼륨에만 있습니다. 아래 두 파일과 `.env`를 정기적으로 다른 곳에 옮겨 두어야 합니다. `docker compose down -v`는 이 자료를 모두 지우므로 쓰지 않습니다.
```bash
docker compose exec -T db pg_dump -U marketon -Fc marketon > marketon.dump
docker compose exec -T backend tar -cz media private_media > photos.tar.gz
```
되돌리기 (지금 자료를 덮어씀):
```bash
docker compose stop backend
docker compose exec -T db pg_restore -U marketon -d marketon --clean --if-exists < marketon.dump
docker compose start backend
docker compose exec -T backend tar -xz < photos.tar.gz
```

**이 컴퓨터에서 미리 켜 보기**: `.env`의 `FRONTEND_URL`을 `http://marketon.localhost`로 두면 https 없이 켜집니다.

### 인증 문자 준비하기 (알리고)
회원가입에는 휴대폰 인증 문자가 꼭 필요합니다. 문을 열기 전에 [알리고](https://smartsms.aligo.in)에서 아래 순서로 준비합니다.

1. 회원가입을 합니다. 사업자라면 사업자 인증도 합니다.
2. **발신번호** 메뉴에서 문자를 보낼 번호를 등록합니다. 서류를 내야 하는 번호는 시간이 걸리므로 먼저 합니다.
3. **문자API > 신청/인증**에서 API 키를 발급하고, **발송 서버 IP**에 서버의 고정 IP를 등록합니다. 해외 서버는 서류 심사에 영업일 2~3일이 걸립니다.
4. 문자 요금을 충전합니다. 충전한 돈이 떨어지면 문자가 나가지 않습니다.
5. 서버의 `.env`에 `ALIGO_API_KEY`, `ALIGO_USER_ID`, `ALIGO_SENDER`를 적고 `docker compose up -d`로 다시 켭니다.
6. 아래 명령의 번호를 내 번호로 바꿔 실행합니다. 문자를 보내지 않고 돈도 들지 않는 시험이며, `준비됨`이 나오면 됩니다.

```bash
docker compose exec backend python manage.py shell -c "from apps.users.sms import aligo_sender; aligo_sender('01000000000', '시험', test=True); print('준비됨')"
```
오류가 나오면 맨 아랫줄에 이유가 있습니다. `결과 코드 -101`은 키나 아이디가 틀렸다는 뜻입니다. 나중에 문자가 안 갈 때도 `docker compose logs --tail 100 backend`에서 같은 이유를 볼 수 있습니다.

> **⚠️ 발신번호는 90일 안에 다시 인증해야 합니다.** API로 문자를 보내면 알리고에 '발신번호 추가인증' 할 일이 생깁니다. 90일 안에 하지 않으면 **인증 문자가 멈춰 아무도 회원가입을 할 수 없습니다.** 알리고가 보내는 알림톡의 [발신번호 인증하기]를 누르거나, 알리고의 **발신번호 > 발신번호 추가인증**에서 합니다. 달력에 두 달마다 알림을 걸어 두는 것이 안전합니다.

## API Base URL
- 개발 환경: `http://localhost:8000/api/`
- 실제 서버: `https://사이트주소/api/`

## 주의사항
- Windows PowerShell 환경에서 실행
- 프론트엔드 스크립트 연결 시 `&&` 사용 금지
- 백엔드와 프론트엔드는 분리된 디렉토리로 관리
