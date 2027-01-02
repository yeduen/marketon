// API는 가격을 "5000.00" 같은 문자열로 내려줌
export const formatPrice = (price: number | string) => `${Number(price).toLocaleString('ko-KR')}원`

/** 저장된 숫자에 '-'를 넣음. 예: '01012345678' → '010-1234-5678' */
export const formatPhone = (phone: string | null | undefined) => (phone ?? '').replace(/^(\d{3})(\d{3,4})(\d{4})$/, '$1-$2-$3')

/** 받침에 맞춰 '로'나 '으로'를 붙임. 예: '배송 완료로', '상품 준비 중으로' */
export const withRo = (word: string) => {
  const final = (word.charCodeAt(word.length - 1) - 0xac00) % 28
  return word + (final === 0 || final === 8 ? '로' : '으로')
}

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
