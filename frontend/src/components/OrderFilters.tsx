import React from 'react'
import { useSearchParams } from 'react-router-dom'
import { orderStatusLabels, type OrderCounts, type OrderFilter, type OrderStatus } from '@/api/orders'

const filters: { value: OrderFilter; label: string }[] = [
  ...(Object.keys(orderStatusLabels) as OrderStatus[]).map(value => ({ value, label: orderStatusLabels[value] })),
  { value: 'refund', label: '환불 신청' },
]

/** 주소의 ?status=에 적힌, 지금 고른 단계 */
export const useOrderFilter = () => {
  const [searchParams] = useSearchParams()
  return filters.find(({ value }) => value === searchParams.get('status'))
}

/** 주문을 단계별로 골라 보는 버튼들. 숫자는 참고용이라 없으면 이름만 보여줌 */
const OrderFilters: React.FC<{ counts: OrderCounts | null }> = ({ counts }) => {
  const [, setSearchParams] = useSearchParams()
  const selected = useOrderFilter()?.value
  const choose = (status?: OrderFilter) => setSearchParams(status ? { status } : {}, { replace: true })

  return (
    <div className="seller__filters" role="group" aria-label="주문 단계">
      <button type="button" aria-pressed={!selected} onClick={() => choose()}>전체</button>
      {filters.map(({ value, label }) => (
        <button key={value} type="button" className={`status--${value}`} aria-pressed={selected === value} onClick={() => choose(value)}>
          {label}{counts && ` ${counts[value]}`}
        </button>
      ))}
    </div>
  )
}

export default OrderFilters
