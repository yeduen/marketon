import React, { useEffect, useState } from 'react'
import { IonButton, IonInput, IonItem, IonLabel } from '@ionic/react'
import { shippingApi, type ShippingSettings as Settings } from '@/api/shipping'
import FieldError from '@/components/FieldError'
import { getErrorMessage } from '@/utils/errors'
import { describeShipping } from '@/utils/format'
import './ShippingSettings.css'

const onlyDigits = (value?: string | null) => (value || '').replace(/\D/g, '')

/** 판매자가 자기 배송비를 정하는 부분. 평소에는 한 줄로 보여주고, 바꿀 때만 입력란을 펼침 */
const ShippingSettings: React.FC = () => {
  const [saved, setSaved] = useState<Settings | null>(null)
  const [failed, setFailed] = useState(false)
  const [editing, setEditing] = useState(false)
  const [fee, setFee] = useState('')
  const [freeOver, setFreeOver] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const load = () => {
    setFailed(false)
    shippingApi.get().then(setSaved).catch(() => setFailed(true))
  }
  useEffect(load, [])

  const open = () => {
    if (!saved) return
    setFee(String(saved.shipping_fee))
    setFreeOver(saved.free_shipping_over === null ? '' : String(saved.free_shipping_over))
    setError('')
    setEditing(true)
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (busy) return
    if (!fee) {
      setError('배송비를 입력해주세요. 무료배송이면 0을 넣으세요.')
      return
    }
    setBusy(true)
    setError('')
    try {
      setSaved(await shippingApi.update({
        shipping_fee: Number(fee),
        free_shipping_over: freeOver ? Number(freeOver) : null,
      }))
      setEditing(false)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  if (failed) {
    return (
      <div className="shipping-settings">
        <span>배송비 설정을 불러오지 못했습니다.</span>
        <IonButton size="small" fill="outline" onClick={load}>다시 시도</IonButton>
      </div>
    )
  }
  if (!saved) return null

  if (!editing) {
    return (
      <div className="shipping-settings">
        <span><strong>내 배송비</strong> {describeShipping(saved)}</span>
        <IonButton size="small" fill="outline" onClick={open}>배송비 바꾸기</IonButton>
      </div>
    )
  }

  return (
    <form className="shipping-settings shipping-settings--editing" onSubmit={handleSubmit} noValidate>
      <IonItem>
        <IonLabel position="stacked">배송비 (원)</IonLabel>
        <IonInput
          type="text"
          inputmode="numeric"
          aria-label="배송비"
          maxlength={6}
          value={fee}
          onIonInput={e => setFee(onlyDigits(e.detail.value))}
          placeholder="예: 3000 (무료배송이면 0)"
          disabled={busy}
        />
      </IonItem>
      <IonItem>
        <IonLabel position="stacked">무료배송 기준 금액 (원)</IonLabel>
        <IonInput
          type="text"
          inputmode="numeric"
          aria-label="무료배송 기준 금액"
          maxlength={9}
          value={freeOver}
          onIonInput={e => setFreeOver(onlyDigits(e.detail.value))}
          placeholder="예: 30000 (없으면 비워두세요)"
          disabled={busy}
        />
      </IonItem>
      <p>한 번에 여러 상품을 주문해도 배송비는 한 번만 받습니다. 이미 들어온 주문의 배송비는 바뀌지 않습니다.</p>
      <FieldError message={error} />
      <div className="shipping-settings__buttons">
        <IonButton size="small" fill="clear" color="medium" disabled={busy} onClick={() => setEditing(false)}>취소</IonButton>
        <IonButton size="small" type="submit" disabled={busy}>{busy ? '저장하는 중...' : '저장'}</IonButton>
      </div>
    </form>
  )
}

export default ShippingSettings
