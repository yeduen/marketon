import React, { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { IonButton, IonContent, IonPage, IonSpinner } from '@ionic/react'
import { ordersApi, type Order } from '@/api/orders'
import OrderCard from '@/components/OrderCard'
import WebNavigation from '@/components/WebNavigation'
import { useAuth } from '@/contexts/AuthContext'
import { isAdmin } from '@/utils/roles'
import './shop.css'

/** 내가 산 주문 목록. received이면 판매자에게 들어온 주문(관리자는 전체) */
const OrdersPage: React.FC<{ received?: boolean }> = ({ received = false }) => {
  const { state } = useAuth()
  const placed: number | undefined = useLocation().state?.placed
  const [orders, setOrders] = useState<Order[]>([])
  const [total, setTotal] = useState(0)
  const [request, setRequest] = useState({ page: 1 })
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')

  useEffect(() => {
    let cancelled = false
    setStatus('loading')
    ordersApi.list(request.page, received)
      .then((data) => {
        if (cancelled) return
        // 보는 사이 새 주문이 들어와 밀려난 주문이 두 번 나오지 않게 함
        setOrders(prev => (request.page === 1
          ? data.results
          : [...prev, ...data.results.filter(order => !prev.some(({ id }) => id === order.id))]))
        setTotal(data.count)
        setStatus('ready')
      })
      .catch(() => {
        if (!cancelled) setStatus('error')
      })
    return () => { cancelled = true }
  }, [request, received])

  const replace = (changed: Order) => setOrders(prev => prev.map(order => (order.id === changed.id ? changed : order)))

  return (
    <IonPage>
      <WebNavigation />
      <IonContent>
        <div className="shop">
          <div className="shop__title">
            <h1>{!received ? '주문 내역' : isAdmin(state.user) ? '전체 주문' : '들어온 주문'}</h1>
            {received ? <Link to="/products/manage">상품 관리</Link> : <Link to="/cart">장바구니</Link>}
          </div>
          {!!placed && !received && (
            <p className="shop__notice shop__notice--done" role="status">
              주문이 접수되었습니다.{placed > 1 && ` 판매자가 달라 주문 ${placed}건으로 나뉘었습니다.`}
            </p>
          )}

          <div style={{ marginTop: 'var(--spacing-lg)' }}>
            {orders.map(order => <OrderCard key={order.id} order={order} received={received} onChange={replace} />)}
          </div>

          {status === 'loading' && <div className="shop__empty"><IonSpinner name="crescent" /></div>}
          {status === 'error' && (
            <div className="shop__empty">
              <p>주문을 불러오지 못했습니다.</p>
              <IonButton onClick={() => setRequest(prev => ({ ...prev }))}>다시 시도</IonButton>
            </div>
          )}
          {status === 'ready' && total === 0 && (
            <p className="shop__empty">{received ? '아직 들어온 주문이 없습니다.' : '아직 주문한 상품이 없습니다.'}</p>
          )}
          {status === 'ready' && request.page * 20 < total && (
            <IonButton fill="outline" onClick={() => setRequest(prev => ({ page: prev.page + 1 }))}>더 보기</IonButton>
          )}
        </div>
      </IonContent>
    </IonPage>
  )
}

export default OrdersPage
