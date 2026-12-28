import React, { useEffect } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  IonButton,
  IonButtons,
  IonCard,
  IonCardContent,
  IonCardHeader,
  IonCardTitle,
  IonContent,
  IonHeader,
  IonIcon,
  IonPage,
  IonText,
  IonTitle,
  IonToolbar
} from '@ionic/react'
import { home } from 'ionicons/icons'
import SocialLoginButtons from '@/components/SocialLoginButtons'
import LoginPanel from '@/components/LoginPanel'
import RegisterPanel from '@/components/RegisterPanel'
import { useAuth } from '@/contexts/AuthContext'

// 주소로 바로 들어오거나 로그인이 만료됐을 때 쓰는 화면. 메뉴의 로그인·회원가입 버튼은 창(LoginModalContext)을 띄움
const LoginPage: React.FC<{ mode: 'login' | 'register' }> = ({ mode }) => {
  const { state } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const from = (location.state as any)?.from?.pathname || '/'

  // 로그인되면 원래 가려던 화면으로, 없으면 홈으로 이동
  useEffect(() => {
    if (state.isAuthenticated) {
      navigate(from, { replace: true })
    }
  }, [state.isAuthenticated, navigate, from])

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar>
          <IonTitle>{mode === 'login' ? '로그인' : '회원가입'}</IonTitle>
          <IonButtons slot="end">
            <IonButton aria-label="홈으로" onClick={() => navigate('/')}>
              <IonIcon icon={home} slot="icon-only" />
            </IonButton>
          </IonButtons>
        </IonToolbar>
      </IonHeader>

      <IonContent className="ion-padding">
        <div style={{
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          minHeight: '80vh'
        }}>
          <IonCard>
            <IonCardHeader>
              <IonCardTitle className="ion-text-center">
                MarketOn에 오신 것을 환영합니다
              </IonCardTitle>
            </IonCardHeader>

            <IonCardContent>
              {mode === 'login' ? <LoginPanel returnTo={from} /> : (
                <>
                  <SocialLoginButtons returnTo={from} />
                  <div className="social-login__or">또는 아이디로 가입</div>
                  <RegisterPanel />
                </>
              )}
              <p className="ion-text-center">
                <IonText color="medium">{mode === 'login' ? '계정이 없으신가요? ' : '이미 회원이신가요? '}</IonText>
                {/* 로그인한 뒤 원래 가려던 화면으로 갈 수 있도록 state를 이어서 넘김 */}
                <Link
                  to={mode === 'login' ? '/register' : '/login'}
                  state={location.state}
                  replace
                  style={{ textDecoration: 'none' }}
                >
                  {mode === 'login' ? '회원가입' : '로그인'}
                </Link>
              </p>
            </IonCardContent>
          </IonCard>
        </div>
      </IonContent>
    </IonPage>
  )
}

export default LoginPage
