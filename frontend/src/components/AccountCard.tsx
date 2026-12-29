import React, { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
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
import '@/components/SocialLoginButtons.css'

/** 비밀번호 찾기처럼 로그인하지 않고 쓰는 작은 화면의 틀 */
const AccountCard: React.FC<{ title: string; heading: string; children: ReactNode }> = ({ title, heading, children }) => {
  const navigate = useNavigate()
  return (
    <IonPage>
      <IonHeader>
        <IonToolbar>
          <IonTitle>{title}</IonTitle>
          <IonButtons slot="end">
            <IonButton aria-label="홈으로" onClick={() => navigate('/')}>
              <IonIcon icon={home} slot="icon-only" />
            </IonButton>
          </IonButtons>
        </IonToolbar>
      </IonHeader>
      <IonContent className="ion-padding">
        <IonCard className="social-login__card">
          <IonCardHeader>
            <IonCardTitle className="ion-text-center">{heading}</IonCardTitle>
          </IonCardHeader>
          <IonCardContent>{children}</IonCardContent>
        </IonCard>
      </IonContent>
    </IonPage>
  )
}

export default AccountCard
