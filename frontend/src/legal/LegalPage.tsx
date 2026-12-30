import React, { useEffect, type ReactNode } from 'react'
import { IonPage } from '@ionic/react'
import PageContent from '@/components/PageContent'
import WebNavigation from '@/components/WebNavigation'
import { isDraft } from './company'
import { LEGAL_VERSION } from './version'
import './legal.css'

/** 이용약관과 개인정보처리방침이 함께 쓰는 틀 */
const LegalPage: React.FC<{ title: string; children: ReactNode }> = ({ title, children }) => {
  useEffect(() => {
    const before = document.title
    document.title = `${title} - MarketOn`
    return () => { document.title = before }
  }, [title])

  const [year, month, day] = LEGAL_VERSION.split('-').map(Number)
  return (
    <IonPage>
      <WebNavigation />
      <PageContent>
        <article className="legal">
          <h1>{title}</h1>
          <p>시행일: {year}년 {month}월 {day}일</p>
          {isDraft && (
            <p className="legal__draft">
              아직 초안입니다. [ ] 로 표시한 회사 정보를 채우고 전문가의 검토를 받은 뒤 확정합니다.
            </p>
          )}
          {children}
        </article>
      </PageContent>
    </IonPage>
  )
}

export default LegalPage
