import React, { useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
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
  IonTitle,
  IonToolbar
} from '@ionic/react'
import { home } from 'ionicons/icons'
import LoginPanel from '@/components/LoginPanel'
import { useAuth } from '@/contexts/AuthContext'

// 주소로 바로 들어오거나 로그인이 만료됐을 때 쓰는 화면. 메뉴의 로그인 버튼은 LoginModal을 띄움
const LoginPage: React.FC = () => {
  const { state } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  // 로그인되면 원래 가려던 화면으로, 없으면 홈으로 이동
  useEffect(() => {
    if (state.isAuthenticated) {
      const from = (location.state as any)?.from?.pathname || '/'
      navigate(from, { replace: true })
    }
  }, [state.isAuthenticated, navigate, location])

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar>
          <IonTitle>로그인</IonTitle>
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
              <LoginPanel />
            </IonCardContent>
          </IonCard>
        </div>
      </IonContent>
    </IonPage>
  )
}

export default LoginPage
