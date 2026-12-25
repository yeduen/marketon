import React from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { IonButton, IonContent, IonPage, IonText } from '@ionic/react'
import WebNavigation from '@/components/WebNavigation'

interface ComingSoonPageProps {
  title: string
}

// 아직 옮기지 않은 화면의 자리를 대신하는 안내 페이지
const ComingSoonPage: React.FC<ComingSoonPageProps> = ({ title }) => {
  const navigate = useNavigate()
  const { name } = useParams() // 카테고리 화면이면 고른 카테고리 이름

  return (
    <IonPage>
      <WebNavigation />
      <IonContent className="ion-padding">
        <div style={{ textAlign: 'center', marginTop: '5vh' }}>
          <h1>{name || title}</h1>
          <IonText color="medium">
            <p>준비 중인 화면입니다.</p>
          </IonText>
          <IonButton onClick={() => navigate('/')}>홈으로</IonButton>
        </div>
      </IonContent>
    </IonPage>
  )
}

export default ComingSoonPage
