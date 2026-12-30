// API는 가격을 "5000.00" 같은 문자열로 내려줌
export const formatPrice = (price: number | string) => `${Number(price).toLocaleString('ko-KR')}원`

/** 예: '2026. 12. 30.' */
export const formatDate = (value: string) => new Date(value).toLocaleDateString('ko-KR', { dateStyle: 'medium' })

/** 예: '3,000원 (30,000원 이상 무료)' */
export const describeShipping = ({ shipping_fee, free_shipping_over }: {
  shipping_fee: number
  free_shipping_over: number | null
}) => {
  if (shipping_fee === 0) return '무료배송'
  return formatPrice(shipping_fee) + (free_shipping_over === null ? '' : ` (${formatPrice(free_shipping_over)} 이상 무료)`)
}
