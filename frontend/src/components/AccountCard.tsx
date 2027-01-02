import React, { type ReactNode } from 'react'
import { IonPage } from '@ionic/react'
import PageContent from '@/components/PageContent'
import WebNavigation from '@/components/WebNavigation'
import './AccountCard.css'

/** 로그인, 회원가입, 비밀번호 찾기처럼 로그인하지 않고 쓰는 작은 화면의 틀 */
const AccountCard: React.FC<{ heading: ReactNode; children: ReactNode }> = ({ heading, children }) => (
  <IonPage>
    <WebNavigation />
    <PageContent>
      <section className="account-card">
        <h1>{heading}</h1>
        {children}
      </section>
    </PageContent>
  </IonPage>
)

export default AccountCard
