import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { IonAlert, IonButton } from '@ionic/react'
import { ordersApi, type Order } from '@/api/orders'
import { refundsApi } from '@/api/refunds'
import RefundForm from '@/components/RefundForm'
import RefundPanel from '@/components/RefundPanel'
import TrackingForm from '@/components/TrackingForm'
import { getErrorMessage } from '@/utils/errors'
import { formatPhone, formatPrice, withRo } from '@/utils/format'

interface OrderCardProps {
  order: Order
  /** 판매자 화면에서만 다음 단계로 넘기는 버튼을 보여줌 */
  received: boolean
  onChange: (order: Order) => void
}

const OrderCard: React.FC<OrderCardProps> = ({ order, received, onChange }) => {
  const navigate = useNavigate()
  const [asking, setAsking] = useState<'cancel' | 'next' | 'tracking' | 'refund' | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const title = `'${order.items[0]?.name}'${order.items.length > 1 ? ` 외 ${order.items.length - 1}개` : ''}`
  const next = received ? order.next_status : null
  const shipping = next?.value === 'shipped'

  const run = async (action: () => Promise<Order>) => {
    setBusy(true)
    setError('')
    try {
      onChange(await action())
      setAsking(null)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <article className={`shop__order status--${order.status}`}>
      <header>
        <strong className="shop__status">{order.status_label}</strong>
        <small>
          {new Date(order.created_at).toLocaleString('ko-KR', { dateStyle: 'medium', timeStyle: 'short' })} 주문 {order.order_number}
        </small>
      </header>

      <ul>
        {order.items.map((item) => (
          <li key={item.id} className="shop__line">
            <span>{item.product ? <Link to={`/products/${item.product}`}>{item.name}</Link> : item.name} {item.quantity}개
              {item.can_review && <> <Link to={`/my/reviews?item=${item.id}`} className="shop__review">후기 쓰기</Link></>}
            </span>
            <span>{formatPrice(Number(item.price) * item.quantity)}</span>
          </li>
        ))}
        <li className="shop__line">
          <span>배송비</span>
          <span>{order.shipping_fee ? formatPrice(order.shipping_fee) : '무료'}</span>
        </li>
      </ul>
      <div className="shop__line">
        <small>{order.seller && `판매자 ${order.seller}`}</small>
        <strong>{formatPrice(order.total_price)}</strong>
      </div>
      {order.payment_method && (
        <div className="shop__line">
          <small>{order.payment_method} 결제</small>
          {order.receipt_url && <small><a href={order.receipt_url} target="_blank" rel="noopener noreferrer">영수증</a></small>}
        </div>
      )}
      {order.refund_status && (
        <p className="shop__parcel" role="status">
          {order.refund_status === 'done'
            ? `${formatPrice(order.refund_amount)}을 환불했습니다. 카드사에 따라 며칠 뒤에 반영됩니다.`
            : '환불을 처리하고 있습니다. 잠시 후 이 화면을 다시 열면 확인됩니다.'}
        </p>
      )}

      <address>
        {order.recipient} {formatPhone(order.phone)}<br />
        ({order.postal_code}) {order.address} {order.address_detail}
        {order.memo && <><br />메모: {order.memo}</>}
      </address>

      {order.courier && (
        <p className="shop__parcel">
          {order.courier_label} {order.tracking_number && <strong>{order.tracking_number}</strong>}
        </p>
      )}

      {order.refund_request && <RefundPanel order={order} request={order.refund_request} busy={busy} run={run} />}

      {error && <p className="shop__problem" role="alert">{error}</p>}
      {asking === 'refund' ? (
        <RefundForm
          busy={busy}
          onCancel={() => { setAsking(null); setError('') }}
          onSubmit={(reason, detail, photos) => run(() => refundsApi.request(order.id, reason, detail, photos))}
        />
      ) : asking === 'tracking' ? (
        <TrackingForm
          order={order}
          busy={busy}
          submitLabel={shipping ? '배송 시작' : '저장'}
          onCancel={() => { setAsking(null); setError('') }}
          onSubmit={tracking => run(() => (shipping
            ? ordersApi.setStatus(order.id, 'shipped', tracking)
            : ordersApi.setTracking(order.id, tracking)))}
        />
      ) : (
        <div className="shop__buttons">
          {order.can_cancel && (
            <IonButton size="small" fill="clear" color="danger" disabled={busy} onClick={() => setAsking('cancel')}>주문 취소</IonButton>
          )}
          {!received && (
            <IonButton size="small" fill="clear" disabled={busy} onClick={() => navigate(`/my/inquiries?order=${order.order_number}`)}>문의하기</IonButton>
          )}
          {!received && order.can_request_refund && (
            <IonButton size="small" fill="outline" disabled={busy} onClick={() => setAsking('refund')}>환불 신청</IonButton>
          )}
          {received && order.status === 'shipped' && (
            <IonButton size="small" fill="outline" disabled={busy} onClick={() => setAsking('tracking')}>송장 고치기</IonButton>
          )}
          {next && (
            <IonButton size="small" disabled={busy} onClick={() => setAsking(shipping ? 'tracking' : 'next')}>
              {shipping ? '송장 등록하고 배송 시작' : `${withRo(next.label)} 바꾸기`}
            </IonButton>
          )}
        </div>
      )}

      {/* 창이 완전히 닫힌 뒤에 요청을 보냄. 닫히는 중에 주문이 바뀌면 창이 다시 뜰 수 있음 */}
      <IonAlert
        isOpen={asking === 'cancel'}
        header="주문 취소"
        message={`${title} 주문을 취소할까요? ${order.payment_method && '결제한 금액은 환불됩니다. '}되돌릴 수 없습니다.`}
        buttons={[{ text: '아니요', role: 'cancel' }, { text: '주문 취소', role: 'destructive' }]}
        onDidDismiss={({ detail }) => {
          setAsking(null)
          if (detail.role === 'destructive') run(() => ordersApi.cancel(order.id))
        }}
      />
      {/* IonAlert는 한 번 띄운 뒤에는 바뀐 문구를 반영하지 않으므로, 단계마다 새로 만듦 */}
      {next && !shipping && (
        <IonAlert
          key={next.value}
          isOpen={asking === 'next'}
          header="주문 상태 바꾸기"
          message={`${title} 주문을 ${withRo(next.label)} 바꿀까요? 이전 단계로 되돌릴 수 없습니다.`}
          buttons={[{ text: '아니요', role: 'cancel' }, { text: '바꾸기', role: 'confirm' }]}
          onDidDismiss={({ detail }) => {
            setAsking(null)
            if (detail.role === 'confirm') run(() => ordersApi.setStatus(order.id, next.value))
          }}
        />
      )}
    </article>
  )
}

export default OrderCard
