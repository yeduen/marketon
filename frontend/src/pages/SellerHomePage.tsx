import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { IonButton, IonSpinner } from '@ionic/react'
import { ordersApi, type OrderSummary } from '@/api/orders'
import SellerLayout from '@/components/SellerLayout'

const todos: { key: keyof OrderSummary; title: string; hint: string; path: string; status?: string; unit?: string }[] = [
  { key: 'received', title: '새로 들어온 주문', hint: '확인하고 상품 준비를 시작해주세요.', path: '/seller/orders?status=received' },
  { key: 'preparing', title: '보낼 주문', hint: '보낸 뒤 송장번호를 등록해주세요.', path: '/seller/orders?status=preparing' },
  { key: 'shipped', title: '배송 중인 주문', hint: '도착하면 배송 완료로 바꿔주세요.', path: '/seller/orders?status=shipped' },
  { key: 'refund', title: '환불 신청', hint: '사진을 확인하고 환불하거나 의견을 남겨주세요.', path: '/seller/orders?status=refund' },
  { key: 'questions', title: '상품 문의', hint: '구매자가 답변을 기다리고 있습니다.', path: '/seller/questions', status: 'delivered' },
  { key: 'sold_out', title: '품절된 상품', hint: '재고를 채우면 다시 팔 수 있습니다.', path: '/seller/products', unit: '개' },
]

/** 판매자 센터 첫 화면. 지금 처리할 일을 순서대로 보여줌 */
const SellerHomePage: React.FC = () => {
  const [summary, setSummary] = useState<OrderSummary | null>(null)
  const [failed, setFailed] = useState(false)

  const load = () => {
    setFailed(false)
    ordersApi.summary().then(setSummary).catch(() => setFailed(true))
  }
  useEffect(load, [])

  return (
    <SellerLayout>
      <h1>할 일</h1>
      {failed && (
        <>
          <p>주문 현황을 불러오지 못했습니다.</p>
          <IonButton onClick={load}>다시 시도</IonButton>
        </>
      )}
      {!failed && !summary && <IonSpinner name="crescent" />}
      {!failed && summary && (
        <ul className="seller__todo">
          {todos.map(({ key, title, hint, path, status = key, unit = '건' }) => (
            <li key={key}>
              <Link to={path} className={`status--${status}${summary[key] > 0 ? ' seller__waiting' : ''}`}>
                <div><span>{title}</span><small>{hint}</small></div>
                <strong>{summary[key]}{unit}</strong>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </SellerLayout>
  )
}

export default SellerHomePage
