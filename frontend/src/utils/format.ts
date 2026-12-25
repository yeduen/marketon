// API는 가격을 "5000.00" 같은 문자열로 내려줌
export const formatPrice = (price: number | string) => `${Number(price).toLocaleString('ko-KR')}원`
