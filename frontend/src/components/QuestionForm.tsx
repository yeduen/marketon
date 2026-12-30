import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { IonButton } from '@ionic/react'
import { questionsApi } from '@/api/questions'
import { getErrorMessage } from '@/utils/errors'
import './Inquiry.css'

interface QuestionFormProps {
  product: number
  onAsked: () => void
  onCancel: () => void
}

/** 판매자에게 물을 내용을 적는 칸 */
const QuestionForm: React.FC<QuestionFormProps> = ({ product, onAsked, onCancel }) => {
  const [body, setBody] = useState('')
  const [secret, setSecret] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (busy) return
    if (!body.trim()) {
      setError('궁금한 점을 적어주세요.')
      return
    }
    setBusy(true)
    setError('')
    try {
      await questionsApi.ask(product, body, secret)
      onAsked()
    } catch (err) {
      setError(getErrorMessage(err))
      setBusy(false)
    }
  }

  return (
    <form className="inquiry-form" onSubmit={submit} noValidate>
      <label>
        궁금한 점
        <textarea
          rows={4}
          maxLength={1000}
          value={body}
          disabled={busy}
          placeholder="예: 언제 수확한 상품인가요? 이름이나 전화번호는 적지 마세요."
          onChange={(e) => { setBody(e.target.value); setError('') }}
        />
      </label>
      <label className="question__secret">
        <input type="checkbox" checked={secret} disabled={busy} onChange={e => setSecret(e.target.checked)} />
        비밀글로 묻기 (나와 판매자, 관리자만 볼 수 있습니다)
      </label>
      <p><small>이미 주문한 상품의 취소, 환불, 결제는 <Link to="/my/inquiries">1:1 문의</Link>로 알려주세요.</small></p>
      {error && <p role="alert">{error}</p>}
      <div className="inquiry-form__buttons">
        <IonButton size="small" type="button" fill="clear" color="medium" disabled={busy} onClick={onCancel}>닫기</IonButton>
        <IonButton size="small" type="submit" disabled={busy}>{busy ? '보내는 중...' : '문의 보내기'}</IonButton>
      </div>
    </form>
  )
}

export default QuestionForm
