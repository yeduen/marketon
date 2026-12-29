import React from 'react'
import { IonButton, IonSpinner } from '@ionic/react'
import type { Order } from '@/api/orders'
import OrderCard from '@/components/OrderCard'
import type { useOrders } from '@/hooks/useOrders'

interface OrderListProps {
  list: ReturnType<typeof useOrders>
  received?: boolean
  emptyText: string
  onChange?: () => void
}

/** 구매자의 주문 내역과 판매자의 주문·배송 화면이 함께 쓰는 목록 */
const OrderList: React.FC<OrderListProps> = ({ list, received = false, emptyText, onChange }) => {
  const { orders, status, hasMore, replace, retry, loadMore } = list
  const handleChange = (order: Order) => {
    replace(order)
    onChange?.()
  }

  return (
    <>
      {orders.map(order => <OrderCard key={order.id} order={order} received={received} onChange={handleChange} />)}
      {status === 'loading' && <div className="shop__empty"><IonSpinner name="crescent" /></div>}
      {status === 'error' && (
        <div className="shop__empty">
          <p>주문을 불러오지 못했습니다.</p>
          <IonButton onClick={retry}>다시 시도</IonButton>
        </div>
      )}
      {status === 'ready' && orders.length === 0 && <p className="shop__empty">{emptyText}</p>}
      {status === 'ready' && hasMore && <IonButton fill="outline" onClick={loadMore}>더 보기</IonButton>}
    </>
  )
}

export default OrderList
