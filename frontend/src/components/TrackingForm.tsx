import React, { useState } from 'react'
import { IonButton } from '@ionic/react'
import { couriers, type Order, type Tracking } from '@/api/orders'

interface TrackingFormProps {
  order: Order
  busy: boolean
  submitLabel: string
  onSubmit: (tracking: Tracking) => void
  onCancel: () => void
}

/** 보낼 때 택배사와 송장번호를 적는 칸 */
const TrackingForm: React.FC<TrackingFormProps> = ({ order, busy, submitLabel, onSubmit, onCancel }) => {
  const [courier, setCourier] = useState(order.courier)
  const [number, setNumber] = useState(order.tracking_number)
  const [error, setError] = useState('')
  const direct = courier === 'direct'

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    if (busy) return
    if (!courier) setError('택배사를 골라주세요.')
    else if (!direct && !/^\d{9,14}$/.test(number.replace(/[\s-]/g, ''))) setError('송장번호를 숫자 9~14자리로 입력해주세요.')
    else onSubmit({ courier, tracking_number: direct ? '' : number })
  }

  return (
    <form className="shop__tracking" onSubmit={handleSubmit} noValidate>
      <label>
        택배사
        <select value={courier} disabled={busy} onChange={(e) => { setCourier(e.target.value); setError('') }}>
          <option value="">선택해주세요</option>
          {couriers.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      {!direct && (
        <label>
          송장번호
          <input
            inputMode="numeric"
            maxLength={20}
            value={number}
            disabled={busy}
            placeholder="예: 123456789012"
            onChange={(e) => { setNumber(e.target.value); setError('') }}
          />
        </label>
      )}
      {error && <p className="shop__problem" role="alert">{error}</p>}
      <div className="shop__buttons">
        <IonButton size="small" fill="clear" color="medium" disabled={busy} onClick={onCancel}>닫기</IonButton>
        <IonButton size="small" type="submit" disabled={busy}>{submitLabel}</IonButton>
      </div>
    </form>
  )
}

export default TrackingForm
