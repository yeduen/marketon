import React, { useState } from 'react'
import { IonButton } from '@ionic/react'
import { MAX_REFUND_PHOTOS, refundReasons, type RefundReason } from '@/api/refunds'
import PhotoPicker from '@/components/PhotoPicker'

interface RefundFormProps {
  busy: boolean
  onSubmit: (reason: RefundReason, detail: string, photos: File[]) => void
  onCancel: () => void
}

/** 구매자가 받은 상품의 문제를 사진과 함께 적는 칸 */
const RefundForm: React.FC<RefundFormProps> = ({ busy, onSubmit, onCancel }) => {
  const [reason, setReason] = useState<RefundReason | ''>('')
  const [detail, setDetail] = useState('')
  const [photos, setPhotos] = useState<File[]>([])
  const [error, setError] = useState('')

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    if (busy) return
    if (!reason) setError('이유를 골라주세요.')
    else if (!detail.trim()) setError('어떤 문제가 있는지 적어주세요.')
    else if (!photos.length && reason !== 'missing') setError('상품 상태가 보이는 사진을 올려주세요.')
    else {
      setError('')
      onSubmit(reason, detail, reason === 'missing' ? [] : photos)
    }
  }

  return (
    <form className="shop__tracking" onSubmit={handleSubmit} noValidate>
      <p>
        신선식품은 받은 뒤 48시간 안에 신청해주세요. 늦을수록 배송 중에 생긴 문제인지 확인하기 어렵습니다.
        신청은 주문마다 한 번만 할 수 있습니다.
      </p>
      <label>
        이유
        <select value={reason} disabled={busy} onChange={(e) => { setReason(e.target.value as RefundReason); setError('') }}>
          <option value="">선택해주세요</option>
          {refundReasons.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      <label className="shop__wide">
        설명
        <textarea
          rows={3}
          maxLength={1000}
          value={detail}
          disabled={busy}
          placeholder="예: 감자 10개 중 3개가 물러 있었습니다."
          onChange={(e) => { setDetail(e.target.value); setError('') }}
        />
      </label>
      {reason !== 'missing' && (
        <div>
          <PhotoPicker photos={photos} max={MAX_REFUND_PHOTOS} disabled={busy} onChange={setPhotos} onProblem={setError} />
          <small>{MAX_REFUND_PHOTOS}장까지 올릴 수 있고, 판매자와 관리자만 볼 수 있습니다.</small>
        </div>
      )}
      {error && <p className="shop__problem" role="alert">{error}</p>}
      <div className="shop__buttons">
        <IonButton size="small" fill="clear" color="medium" disabled={busy} onClick={onCancel}>닫기</IonButton>
        <IonButton size="small" type="submit" disabled={busy}>{busy ? '보내는 중...' : '환불 신청'}</IonButton>
      </div>
    </form>
  )
}

export default RefundForm
