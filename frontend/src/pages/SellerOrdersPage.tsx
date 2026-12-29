import React, { useCallback, useEffect, useState } from 'react'
import { ordersApi, type OrderSummary } from '@/api/orders'
import OneOrderNotice, { useOrderNumber } from '@/components/OneOrderNotice'
import OrderFilters, { useOrderFilter } from '@/components/OrderFilters'
import OrderList from '@/components/OrderList'
import SellerLayout from '@/components/SellerLayout'
import { useAuth } from '@/contexts/AuthContext'
import { useOrders } from '@/hooks/useOrders'
import { isAdmin } from '@/utils/roles'
import './shop.css'

/** 들어온 주문을 단계별로 보고 처리하는 화면. 관리자에게는 모든 주문이 보임 */
const SellerOrdersPage: React.FC = () => {
  const { state } = useAuth()
  const filter = useOrderFilter()
  const number = useOrderNumber()
  const list = useOrders(true, filter?.value, number)
  const [summary, setSummary] = useState<OrderSummary | null>(null)

  const loadSummary = useCallback(() => {
    ordersApi.summary().then(setSummary).catch(() => setSummary(null))
  }, [])
  useEffect(loadSummary, [loadSummary])

  return (
    <SellerLayout>
      <div className="shop">
        <h1>{isAdmin(state.user) ? '전체 주문·배송' : '주문·배송'}</h1>
        {number ? <OneOrderNotice number={number} /> : <OrderFilters counts={summary} />}
        <OrderList
          list={list}
          received
          emptyText={number ? '주문을 찾을 수 없습니다.' : filter?.value === 'refund' ? '확인할 환불 신청이 없습니다.' : filter ? `'${filter.label}' 단계의 주문이 없습니다.` : '아직 들어온 주문이 없습니다.'}
          onChange={loadSummary}
        />
      </div>
    </SellerLayout>
  )
}

export default SellerOrdersPage
