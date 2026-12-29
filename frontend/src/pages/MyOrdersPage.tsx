import React, { useCallback, useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { ordersApi, type OrderCounts } from '@/api/orders'
import MyLayout from '@/components/MyLayout'
import OneOrderNotice, { useOrderNumber } from '@/components/OneOrderNotice'
import OrderFilters, { useOrderFilter } from '@/components/OrderFilters'
import OrderList from '@/components/OrderList'
import { useOrders } from '@/hooks/useOrders'
import './shop.css'

/** 내가 산 주문 목록 */
const MyOrdersPage: React.FC = () => {
  const placed: number | undefined = useLocation().state?.placed
  const filter = useOrderFilter()
  const number = useOrderNumber()
  const list = useOrders(false, filter?.value, number)
  const [counts, setCounts] = useState<OrderCounts | null>(null)

  const loadCounts = useCallback(() => {
    ordersApi.mine().then(setCounts).catch(() => setCounts(null))
  }, [])
  useEffect(loadCounts, [loadCounts])

  return (
    <MyLayout>
      <div className="shop">
        <h1>주문 내역</h1>
        {!!placed && (
          <p className="shop__notice shop__notice--done" role="status">
            결제가 끝나고 주문이 접수되었습니다.{placed > 1 && ` 판매자가 달라 주문 ${placed}건으로 나뉘었습니다.`}
          </p>
        )}
        {number ? <OneOrderNotice number={number} /> : <OrderFilters counts={counts} />}
        <OrderList
          list={list}
          emptyText={number ? '주문을 찾을 수 없습니다.' : filter?.value === 'refund' ? '확인 중인 환불 신청이 없습니다.' : filter ? `'${filter.label}' 단계의 주문이 없습니다.` : '아직 주문한 상품이 없습니다.'}
          onChange={loadCounts}
        />
      </div>
    </MyLayout>
  )
}

export default MyOrdersPage
