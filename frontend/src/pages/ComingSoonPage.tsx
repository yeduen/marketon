import React from 'react'
import { useNavigate } from 'react-router-dom'
import { IonButton, IonPage } from '@ionic/react'
import PageContent from '@/components/PageContent'
import WebNavigation from '@/components/WebNavigation'

interface ComingSoonPageProps {
  title: string
}

// 아직 옮기지 않은 화면의 자리를 대신하는 안내 페이지
const ComingSoonPage: React.FC<ComingSoonPageProps> = ({ title }) => {
  const navigate = useNavigate()

  return (
    <IonPage>
      <WebNavigation />
      <PageContent>
        <header className="page-banner">
          <span className="season-circle" aria-hidden="true">🌱</span>
          <div>
            <h1>{title}</h1>
            <p>준비 중인 화면입니다.</p>
          </div>
        </header>
        <div className="ion-padding ion-text-center">
          <IonButton onClick={() => navigate('/')}>홈으로</IonButton>
        </div>
      </PageContent>
    </IonPage>
  )
}

export default ComingSoonPage
