import React, { useState } from 'react'
import { IonButton } from '@ionic/react'
import { getErrorMessage } from '@/utils/errors'
import './Inquiry.css'

interface ReplyFormProps {
  label: string
  /** 이미 쓴 글. 없으면 빈 문자열 */
  text: string
  maxLength: number
  submitLabel: string
  onSubmit: (text: string) => Promise<void>
  /** 없으면 닫기 버튼도 없음 */
  onCancel?: () => void
}

/** 문의의 답변이나 후기의 답글을 쓰는 칸 */
const ReplyForm: React.FC<ReplyFormProps> = ({ label, text, maxLength, submitLabel, onSubmit, onCancel }) => {
  const [value, setValue] = useState(text)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (busy) return
    if (!value.trim()) {
      setError('내용을 적어주세요.')
      return
    }
    setBusy(true)
    setError('')
    try {
      await onSubmit(value)
    } catch (err) {
      setError(getErrorMessage(err))
      setBusy(false)
    }
  }

  return (
    <form className="inquiry-form" onSubmit={submit} noValidate>
      <label>
        {label}
        <textarea rows={4} maxLength={maxLength} value={value} disabled={busy} onChange={(e) => { setValue(e.target.value); setError('') }} />
      </label>
      {error && <p role="alert">{error}</p>}
      <div className="inquiry-form__buttons">
        {onCancel && <IonButton size="small" type="button" fill="clear" color="medium" disabled={busy} onClick={onCancel}>닫기</IonButton>}
        <IonButton size="small" type="submit" disabled={busy}>{busy ? '보내는 중...' : submitLabel}</IonButton>
      </div>
    </form>
  )
}

export default ReplyForm
