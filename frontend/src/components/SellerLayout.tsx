import React, { type ReactNode } from 'react'
import SideMenuLayout from '@/components/SideMenuLayout'

const menu = [
  { name: '할 일', path: '/seller' },
  { name: '주문·배송', path: '/seller/orders' },
  { name: '상품 관리', path: '/seller/products' },
  { name: '상품 등록', path: '/seller/products/new' },
  { name: '상품 문의', path: '/seller/questions' },
  { name: '후기', path: '/seller/reviews' },
  { name: '농부스토리', path: '/seller/stories' },
  { name: '상점 정보', path: '/seller/shop' },
  { name: '배송비', path: '/seller/shipping' },
  { name: '정산', path: '/seller/settlement' },
]

/** 판매자 센터의 모든 화면이 함께 쓰는 틀 */
const SellerLayout: React.FC<{ children: ReactNode }> = ({ children }) => (
  <SideMenuLayout title="판매자 센터" menu={menu}>{children}</SideMenuLayout>
)

export default SellerLayout
