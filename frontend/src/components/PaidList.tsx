import React from 'react'
import type { Settlement } from '@/api/settlements'
import AmountLines from '@/components/AmountLines'
import { formatPrice } from '@/utils/format'

/** 지난 정산 내역. 누르면 계산 과정이 펼쳐짐 */
const PaidList: React.FC<{ paid: Settlement[]; showSeller?: boolean }> = ({ paid, showSeller }) => {
  if (paid.length === 0) return <p className="settlement__hint">아직 정산한 내역이 없습니다.</p>
  return (
    <ul className="settlement__paid">
      {paid.map((item) => (
        <li key={item.id}>
          <details>
            <summary>
              <span>
                {new Date(item.created_at).toLocaleDateString('ko-KR', { dateStyle: 'medium' })}
                {showSeller && ` ${item.username || '탈퇴한 판매자'}`}
              </span>
              <strong>{formatPrice(item.amount)}</strong>
            </summary>
            <AmountLines amounts={item} />
            <p className="settlement__hint">주문 {item.order_count}건, {item.bank} {item.number} {item.holder}</p>
          </details>
        </li>
      ))}
    </ul>
  )
}

export default PaidList
