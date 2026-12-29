import { useEffect, useState } from 'react'
import { ordersApi, type Order, type OrderFilter } from '@/api/orders'

/** 주문 목록을 20개씩 불러옴. received이면 나에게 들어온 주문(관리자는 전체). number가 있으면 그 주문 하나만 */
export const useOrders = (received: boolean, filter?: OrderFilter, number?: string) => {
  const [orders, setOrders] = useState<Order[]>([])
  const [total, setTotal] = useState(0)
  const [request, setRequest] = useState({ page: 1, filter, number })
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')

  // 다른 단계를 고르면 첫 페이지부터 다시 불러옴
  if (request.filter !== filter || request.number !== number) {
    setRequest({ page: 1, filter, number })
    setOrders([])
    setStatus('loading')
  }

  useEffect(() => {
    let cancelled = false
    setStatus('loading')
    ordersApi.list(request.page, received, request.filter, request.number)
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

  return {
    orders,
    status,
    hasMore: request.page * 20 < total,
    replace: (changed: Order) => setOrders(prev => prev.map(order => (order.id === changed.id ? changed : order))),
    retry: () => setRequest(prev => ({ ...prev })),
    loadMore: () => setRequest(prev => ({ ...prev, page: prev.page + 1 })),
  }
}
