import React from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'

/** 주소의 ?order=에 적힌 주문번호. 알림을 눌러 들어오면 그 주문만 보여줌 */
export const useOrderNumber = () => useSearchParams()[0].get('order') || undefined

/** 주문 하나만 보고 있을 때 단계 버튼 대신 보여줌 */
const OneOrderNotice: React.FC<{ number: string }> = ({ number }) => (
  <p className="shop__notice shop__notice--done">
    주문 {number}만 보고 있습니다. <Link to={useLocation().pathname}>모든 주문 보기</Link>
  </p>
)

export default OneOrderNotice
