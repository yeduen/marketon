import React, { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { IonButton } from '@ionic/react'
import { ordersApi, type Order } from '@/api/orders'
import { inquiryKinds, supportApi, type InquiryKind } from '@/api/support'
import { getErrorMessage } from '@/utils/errors'
import './Inquiry.css'

const describe = ({ items, created_at }: Order) => (
  `${new Date(created_at).toLocaleDateString('ko-KR', { month: 'long', day: 'numeric' })} ${items[0]?.name ?? ''}${items.length > 1 ? ` 외 ${items.length - 1}개` : ''}`)

/** 1:1 문의를 쓰는 칸. 주소에 ?order=주문번호나 ?kind=가 있으면 미리 골라 둠 */
const InquiryForm: React.FC<{ onAsked: () => void }> = ({ onAsked }) => {
  const [searchParams] = useSearchParams()
  const given = searchParams.get('order') ?? ''
  const [kind, setKind] = useState<InquiryKind | ''>(
    inquiryKinds.find(({ value }) => value === searchParams.get('kind'))?.value ?? (given ? 'order' : ''))
  const [order, setOrder] = useState(given)
  const [orders, setOrders] = useState<Order[]>([])
  const [body, setBody] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)

  // 주문은 고르지 않아도 되는 것이라, 불러오지 못하면 고르는 칸만 보이지 않음
  useEffect(() => {
    let cancelled = false
    ordersApi.list(1, false).then(({ results }) => { if (!cancelled) setOrders(results) }).catch(() => {})
    return () => { cancelled = true }
  }, [])

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (busy) return
    setDone(false)
    if (!kind) {
      setError('무엇에 대한 문의인지 골라주세요.')
      return
    }
    if (!body.trim()) {
      setError('문의할 내용을 적어주세요.')
      return
    }
    setBusy(true)
    setError('')
    try {
      await supportApi.ask({ kind, body, order: order || null })
      setKind('')
      setOrder('')
      setBody('')
      setDone(true)
      onAsked()
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="inquiry-form" onSubmit={submit} noValidate>
      <label>
        무엇에 대한 문의인가요?
        <select value={kind} disabled={busy} onChange={(e) => { setKind(e.target.value as InquiryKind); setError(''); setDone(false) }}>
          <option value="">선택해주세요</option>
          {inquiryKinds.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      {(orders.length > 0 || order) && (
        <label>
          관련된 주문 (없으면 비워두세요)
          <select value={order} disabled={busy} onChange={e => setOrder(e.target.value)}>
            <option value="">선택 안 함</option>
            {given && !orders.some(({ order_number }) => order_number === given) && <option value={given}>주문 {given}</option>}
            {orders.map(item => <option key={item.id} value={item.order_number}>{describe(item)} ({item.order_number})</option>)}
          </select>
        </label>
      )}
      <label>
        내용
        <textarea
          rows={6}
          maxLength={2000}
          value={body}
          disabled={busy}
          placeholder="언제 무슨 일이 있었는지 적어주시면 더 빨리 도와드릴 수 있습니다. 비밀번호나 카드번호는 적지 마세요."
          onChange={(e) => { setBody(e.target.value); setError(''); setDone(false) }}
        />
      </label>
      {error && <p role="alert">{error}</p>}
      {done && <p role="status" className="inquiry-done">문의를 보냈습니다. 답변하면 알림으로 알려드립니다.</p>}
      <div className="inquiry-form__buttons">
        <IonButton type="submit" disabled={busy}>{busy ? '보내는 중...' : '문의 보내기'}</IonButton>
      </div>
    </form>
  )
}

export default InquiryForm
