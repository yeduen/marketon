import React, { useState } from 'react'
import { IonAlert, IonButton } from '@ionic/react'
import type { Order } from '@/api/orders'
import { refundsApi, type RefundRequest } from '@/api/refunds'
import RefundPhoto from '@/components/RefundPhoto'
import { formatPrice } from '@/utils/format'

interface RefundPanelProps {
  order: Order
  request: RefundRequest
  busy: boolean
  run: (action: () => Promise<Order>) => void
}

type Mode = 'approve' | 'reject' | 'object'

/** 환불 신청 내용과 결과. 판매자와 관리자에게는 처리하는 버튼도 보여줌 */
const RefundPanel: React.FC<RefundPanelProps> = ({ order, request, busy, run }) => {
  const total = Number(order.total_price)
  const [mode, setMode] = useState<Mode | null>(null)
  const [amount, setAmount] = useState('')
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const [confirming, setConfirming] = useState(false)

  const open = (next: Mode) => {
    setAmount(String(total))
    setText(next === 'object' ? request.opinion : '')
    setError('')
    setMode(next)
  }

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    if (busy) return
    if (mode === 'approve') {
      if (!Number(amount) || Number(amount) > total) setError(`1원부터 ${formatPrice(total)}까지 입력해주세요.`)
      else setConfirming(true)
    } else if (!text.trim()) {
      setError('내용을 적어주세요.')
    } else {
      setMode(null)
      run(() => (mode === 'reject' ? refundsApi.reject(order.id, text) : refundsApi.object(order.id, text)))
    }
  }

  return (
    <section className="shop__refund">
      <div className="shop__line">
        <strong>환불 신청: {request.reason_label}</strong>
        <strong className={`shop__refund-status shop__refund-status--${request.status}`}>{request.status_label}</strong>
      </div>
      <p>{request.detail}</p>
      {request.photos.length > 0 && (
        <div className="shop__photos">
          {request.photos.map((photo, index) => (
            <RefundPhoto key={photo} order={order.id} photo={photo} name={`환불 신청 사진 ${index + 1}`} />
          ))}
        </div>
      )}
      {request.opinion && <p><small>판매자 의견</small><br />{request.opinion}</p>}
      {request.decision_reason && <p><small>거절한 이유</small><br />{request.decision_reason}</p>}
      {request.status === 'requested' && !request.can_approve && (
        <p><small>판매자나 관리자가 확인하고 있습니다. 결과는 이 화면에 나옵니다.</small></p>
      )}

      {request.can_approve && !mode && (
        <div className="shop__buttons">
          <IonButton size="small" fill="clear" disabled={busy} onClick={() => open('object')}>
            {request.opinion ? '의견 고치기' : '반대 의견 남기기'}
          </IonButton>
          {request.can_reject && (
            <IonButton size="small" fill="outline" color="danger" disabled={busy} onClick={() => open('reject')}>거절</IonButton>
          )}
          <IonButton size="small" disabled={busy} onClick={() => open('approve')}>환불하기</IonButton>
        </div>
      )}
      {request.can_approve && mode && (
        <form className="shop__tracking" onSubmit={handleSubmit} noValidate>
          {mode === 'approve' ? (
            <label>
              환불할 금액 (원)
              <input
                inputMode="numeric"
                value={amount}
                disabled={busy}
                onChange={(e) => { setAmount(e.target.value.replace(/\D/g, '').slice(0, 9)); setError('') }}
              />
              <small>전액은 {formatPrice(total)}입니다. 일부만 상했으면 그만큼만 적어주세요.</small>
            </label>
          ) : (
            <label className="shop__wide">
              {mode === 'reject' ? '거절하는 이유 (구매자에게 보입니다)' : '반대 의견 (구매자와 관리자에게 보이고, 관리자가 결정합니다)'}
              <textarea
                rows={3}
                maxLength={1000}
                value={text}
                disabled={busy}
                onChange={(e) => { setText(e.target.value); setError('') }}
              />
            </label>
          )}
          {error && <p className="shop__problem" role="alert">{error}</p>}
          <div className="shop__buttons">
            <IonButton size="small" fill="clear" color="medium" disabled={busy} onClick={() => setMode(null)}>닫기</IonButton>
            <IonButton size="small" type="submit" color={mode === 'reject' ? 'danger' : 'primary'} disabled={busy}>
              {{ approve: '환불하기', reject: '신청 거절', object: '의견 남기기' }[mode]}
            </IonButton>
          </div>
        </form>
      )}

      {/* IonAlert는 한 번 띄운 뒤에는 바뀐 문구를 반영하지 않으므로, 띄울 때마다 새로 만듦 */}
      {confirming && (
        <IonAlert
          isOpen
          header="환불하기"
          message={`구매자에게 ${formatPrice(Number(amount))}을 돌려줄까요? ${Number(amount) === total ? '전액이라 주문도 끝납니다. ' : ''}되돌릴 수 없습니다.`}
          buttons={[{ text: '아니요', role: 'cancel' }, { text: '환불하기', role: 'confirm' }]}
          onDidDismiss={({ detail }) => {
            setConfirming(false)
            if (detail.role !== 'confirm') return
            setMode(null)
            run(() => refundsApi.approve(order.id, Number(amount)))
          }}
        />
      )}
    </section>
  )
}

export default RefundPanel
