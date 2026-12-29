import React from 'react'
import { Link, useLocation } from 'react-router-dom'
import { IonContent, IonPage } from '@ionic/react'
import OrderList from '@/components/OrderList'
import WebNavigation from '@/components/WebNavigation'
import { useOrders } from '@/hooks/useOrders'
import './shop.css'

/** 내가 산 주문 목록 */
const OrdersPage: React.FC = () => {
  const placed: number | undefined = useLocation().state?.placed
  const list = useOrders(false)

  return (
    <IonPage>
      <WebNavigation />
      <IonContent>
        <div className="shop">
          <div className="shop__title">
            <h1>주문 내역</h1>
            <Link to="/cart">장바구니</Link>
          </div>
          {!!placed && (
            <p className="shop__notice shop__notice--done" role="status">
              결제가 끝나고 주문이 접수되었습니다.{placed > 1 && ` 판매자가 달라 주문 ${placed}건으로 나뉘었습니다.`}
            </p>
          )}
          <div style={{ marginTop: 'var(--spacing-lg)' }}>
            <OrderList list={list} emptyText="아직 주문한 상품이 없습니다." />
          </div>
        </div>
      </IonContent>
    </IonPage>
  )
}

export default OrdersPage
