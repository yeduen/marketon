import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { IonButton, IonSpinner } from '@ionic/react'
import { ordersApi, type OrderCounts, type OrderStatus } from '@/api/orders'
import MyLayout from '@/components/MyLayout'
import { useAuth } from '@/contexts/AuthContext'
import { useCart } from '@/contexts/CartContext'
import { useWishes } from '@/contexts/WishesContext'
import './my.css'

const steps: { status: OrderStatus; label: string }[] = [
  { status: 'received', label: '주문 접수' },
  { status: 'preparing', label: '준비 중' },
  { status: 'shipped', label: '배송 중' },
  { status: 'delivered', label: '배송 완료' },
]

/** 마이페이지 첫 화면. 내 주문이 어디까지 왔는지 보여줌 */
const MyHomePage: React.FC = () => {
  const { state: { user } } = useAuth()
  const { cart } = useCart()
  const { wished } = useWishes()
  const [counts, setCounts] = useState<OrderCounts | null>(null)
  const [failed, setFailed] = useState(false)

  const load = () => {
    setFailed(false)
    ordersApi.mine().then(setCounts).catch(() => setFailed(true))
  }
  useEffect(load, [])

  const rows = counts && [
    { title: '환불 신청', hint: '판매자나 관리자가 확인하고 있는 신청입니다.', path: '/my/orders?status=refund', status: 'refund', count: counts.refund, unit: '건' },
    { title: '취소·환불', hint: '취소했거나 전액 환불된 주문입니다.', path: '/my/orders?status=cancelled', status: 'cancelled', count: counts.cancelled, unit: '건' },
    { title: '장바구니', hint: '담아 두고 아직 주문하지 않은 상품입니다.', path: '/cart', status: 'received', count: cart?.items.length ?? 0, unit: '개' },
    { title: '찜한 상품', hint: '하트를 눌러 모아 둔 상품입니다.', path: '/my/wishes', status: 'refund', count: wished?.size ?? 0, unit: '개' },
  ]

  return (
    <MyLayout>
      <h1>{user?.first_name || user?.username}님, 안녕하세요</h1>
      {failed && (
        <>
          <p>주문 현황을 불러오지 못했습니다.</p>
          <IonButton onClick={load}>다시 시도</IonButton>
        </>
      )}
      {!failed && !counts && <IonSpinner name="crescent" />}
      {!failed && counts && rows && (
        <>
          <ol className="my-steps" aria-label="내 주문 진행 상황">
            {steps.map(({ status, label }) => (
              <li key={status} className={`status--${status}`}>
                <Link to={`/my/orders?status=${status}`} aria-label={`${label} ${counts[status]}건`}>
                  <strong>{counts[status]}</strong>
                  <span>{label}</span>
                </Link>
              </li>
            ))}
          </ol>
          <ul className="seller__todo">
            {rows.map(({ title, hint, path, status, count, unit }) => (
              <li key={title}>
                <Link to={path} className={`status--${status}${count > 0 ? ' seller__waiting' : ''}`}>
                  <div><span>{title}</span><small>{hint}</small></div>
                  <strong>{count}{unit}</strong>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </MyLayout>
  )
}

export default MyHomePage
