import React, { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ordersApi, orderStatusLabels, type OrderStatus, type OrderSummary } from '@/api/orders'
import OrderList from '@/components/OrderList'
import SellerLayout from '@/components/SellerLayout'
import { useAuth } from '@/contexts/AuthContext'
import { useOrders } from '@/hooks/useOrders'
import { isAdmin } from '@/utils/roles'
import './shop.css'

const statuses = Object.keys(orderStatusLabels) as OrderStatus[]

/** 들어온 주문을 단계별로 보고 처리하는 화면. 관리자에게는 모든 주문이 보임 */
const SellerOrdersPage: React.FC = () => {
  const { state } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const filter = statuses.find(status => status === searchParams.get('status'))
  const list = useOrders(true, filter)
  const [summary, setSummary] = useState<OrderSummary | null>(null)

  // 숫자는 참고용이라 불러오지 못하면 숫자 없이 보여줌
  const loadSummary = useCallback(() => {
    ordersApi.summary().then(setSummary).catch(() => setSummary(null))
  }, [])
  useEffect(loadSummary, [loadSummary])

  const choose = (status?: OrderStatus) => setSearchParams(status ? { status } : {}, { replace: true })

  return (
    <SellerLayout>
      <div className="shop">
        <h1>{isAdmin(state.user) ? '전체 주문·배송' : '주문·배송'}</h1>
        <div className="seller__filters" role="group" aria-label="주문 단계">
          <button type="button" aria-pressed={!filter} onClick={() => choose()}>전체</button>
          {statuses.map(status => (
            <button key={status} type="button" aria-pressed={filter === status} onClick={() => choose(status)}>
              {orderStatusLabels[status]}{summary && ` ${summary[status]}`}
            </button>
          ))}
        </div>
        <OrderList
          list={list}
          received
          emptyText={filter ? `'${orderStatusLabels[filter]}' 단계의 주문이 없습니다.` : '아직 들어온 주문이 없습니다.'}
          onChange={loadSummary}
        />
      </div>
    </SellerLayout>
  )
}

export default SellerOrdersPage
