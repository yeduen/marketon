import React, { useCallback, useState } from 'react'
import { Link } from 'react-router-dom'
import { IonButton, IonPage } from '@ionic/react'
import { supportApi, type Inquiry } from '@/api/support'
import InquiryCard from '@/components/InquiryCard'
import PagedList from '@/components/PagedList'
import PageContent from '@/components/PageContent'
import ReplyForm from '@/components/ReplyForm'
import WebNavigation from '@/components/WebNavigation'
import { usePagedList } from '@/hooks/usePagedList'
import '@/components/SideMenuLayout.css'
import './settlement.css'

/** 답변을 쓰거나 고치는 칸 */
const Answer: React.FC<{ inquiry: Inquiry; onAnswered: (inquiry: Inquiry) => void }> = ({ inquiry, onAnswered }) => {
  const [open, setOpen] = useState(!inquiry.answered_at)

  return open ? (
    <ReplyForm
      label="답변"
      text={inquiry.answer}
      maxLength={2000}
      submitLabel="답변 보내기"
      onCancel={inquiry.answered_at ? () => setOpen(false) : undefined}
      onSubmit={async (text) => {
        onAnswered(await supportApi.answer(inquiry.id, text))
        setOpen(false)
      }}
    />
  ) : (
    <div className="inquiry-form__buttons">
      <IonButton size="small" fill="clear" onClick={() => setOpen(true)}>답변 고치기</IonButton>
    </div>
  )
}

const Inquiries: React.FC<{ answered: boolean }> = ({ answered }) => {
  const list = usePagedList(useCallback((page: number) => supportApi.all(page, answered), [answered]))

  return (
    <PagedList
      list={list}
      emptyText={answered ? '아직 답변한 문의가 없습니다.' : '답변을 기다리는 문의가 없습니다.'}
      render={inquiry => (
        <InquiryCard key={inquiry.id} inquiry={inquiry} orderPath="/seller/orders">
          <Answer inquiry={inquiry} onAnswered={list.replace} />
        </InquiryCard>
      )}
    />
  )
}

/** 관리자가 회원의 문의에 답변하는 화면 */
const AdminInquiriesPage: React.FC = () => {
  const [answered, setAnswered] = useState(false)

  return (
    <IonPage>
      <WebNavigation />
      <PageContent>
        <div className="settlement settlement--admin">
          <header>
            <h1>1:1 문의</h1>
            <Link to="/admin">관리자 페이지로</Link>
          </header>
          <p className="settlement__hint">답변을 보내면 회원에게 알림이 갑니다. 기다리는 문의는 오래된 것부터 나옵니다.</p>
          <div className="seller__filters" role="group" aria-label="답변 여부">
            <button type="button" className="status--preparing" aria-pressed={!answered} onClick={() => setAnswered(false)}>답변 기다림</button>
            <button type="button" className="status--delivered" aria-pressed={answered} onClick={() => setAnswered(true)}>답변 완료</button>
          </div>
          <Inquiries key={String(answered)} answered={answered} />
        </div>
      </PageContent>
    </IonPage>
  )
}

export default AdminInquiriesPage
