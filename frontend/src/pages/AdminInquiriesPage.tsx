import React, { useCallback, useState } from 'react'
import { Link } from 'react-router-dom'
import { IonButton, IonPage } from '@ionic/react'
import { supportApi, type Inquiry } from '@/api/support'
import InquiryCard from '@/components/InquiryCard'
import InquiryList from '@/components/InquiryList'
import PageContent from '@/components/PageContent'
import WebNavigation from '@/components/WebNavigation'
import { useInquiries } from '@/hooks/useInquiries'
import { getErrorMessage } from '@/utils/errors'
import '@/components/SideMenuLayout.css'
import './settlement.css'

/** 답변을 쓰거나 고치는 칸 */
const AnswerForm: React.FC<{ inquiry: Inquiry; onAnswered: (inquiry: Inquiry) => void }> = ({ inquiry, onAnswered }) => {
  const [open, setOpen] = useState(!inquiry.answered_at)
  const [answer, setAnswer] = useState(inquiry.answer)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  if (!open) {
    return (
      <div className="inquiry-form__buttons">
        <IonButton size="small" fill="clear" onClick={() => setOpen(true)}>답변 고치기</IonButton>
      </div>
    )
  }

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (busy) return
    if (!answer.trim()) {
      setError('답변을 적어주세요.')
      return
    }
    setBusy(true)
    setError('')
    try {
      onAnswered(await supportApi.answer(inquiry.id, answer))
      setOpen(false)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="inquiry-form" onSubmit={submit} noValidate>
      <label>
        답변
        <textarea rows={4} maxLength={2000} value={answer} disabled={busy} onChange={(e) => { setAnswer(e.target.value); setError('') }} />
      </label>
      {error && <p role="alert">{error}</p>}
      <div className="inquiry-form__buttons">
        {inquiry.answered_at && (
          <IonButton size="small" type="button" fill="clear" color="medium" disabled={busy} onClick={() => { setAnswer(inquiry.answer); setError(''); setOpen(false) }}>
            닫기
          </IonButton>
        )}
        <IonButton size="small" type="submit" disabled={busy}>{busy ? '보내는 중...' : '답변 보내기'}</IonButton>
      </div>
    </form>
  )
}

const Inquiries: React.FC<{ answered: boolean }> = ({ answered }) => {
  const list = useInquiries(useCallback((page: number) => supportApi.all(page, answered), [answered]))

  return (
    <InquiryList
      list={list}
      emptyText={answered ? '아직 답변한 문의가 없습니다.' : '답변을 기다리는 문의가 없습니다.'}
      render={inquiry => (
        <InquiryCard key={inquiry.id} inquiry={inquiry} orderPath="/seller/orders">
          <AnswerForm
            inquiry={inquiry}
            onAnswered={saved => list.setItems(prev => prev.map(item => (item.id === saved.id ? saved : item)))}
          />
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
