import React from 'react'
import type { Settlement, Amounts } from '@/api/settlements'
import { formatPrice } from '@/utils/format'

/** 상품값에서 수수료를 빼고 배송비를 더한 계산 과정 */
const AmountLines: React.FC<{ amounts: Omit<Amounts, 'count'> | Settlement }> = ({ amounts }) => (
  <dl className="settlement__lines">
    <div><dt>상품값</dt><dd>{formatPrice(amounts.items_total)}</dd></div>
    <div><dt>중개 수수료</dt><dd>-{formatPrice(amounts.commission)}</dd></div>
    <div><dt>배송비</dt><dd>+{formatPrice(amounts.shipping_total)}</dd></div>
  </dl>
)

export default AmountLines
