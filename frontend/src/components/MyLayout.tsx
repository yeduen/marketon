import React, { type ReactNode } from 'react'
import SideMenuLayout from '@/components/SideMenuLayout'

const menu = [
  { name: '한눈에 보기', path: '/my' },
  { name: '주문 내역', path: '/my/orders' },
  { name: '찜한 상품', path: '/my/wishes' },
  { name: '내 후기', path: '/my/reviews' },
  { name: '상품 문의', path: '/my/questions' },
  { name: '알림', path: '/my/notifications' },
  { name: '1:1 문의', path: '/my/inquiries' },
  { name: '내 정보', path: '/my/profile' },
]

/** 마이페이지의 모든 화면이 함께 쓰는 틀 */
const MyLayout: React.FC<{ children: ReactNode }> = ({ children }) => (
  <SideMenuLayout title="마이페이지" menu={menu}>{children}</SideMenuLayout>
)

export default MyLayout
