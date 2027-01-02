import React, { type ReactNode } from 'react'
import SideMenuLayout from '@/components/SideMenuLayout'

const menu = [
  { name: '카테고리', path: '/admin' },
  { name: '판매자 승인', path: '/admin/sellers' },
  { name: '판매자 정산', path: '/admin/settlements' },
  { name: '환불 신청', path: '/seller/orders?status=refund' },
  { name: '1:1 문의', path: '/admin/inquiries' },
  { name: '이벤트', path: '/admin/events' },
]

/** 관리자의 모든 화면이 함께 쓰는 틀 */
const AdminLayout: React.FC<{ children: ReactNode }> = ({ children }) => (
  <SideMenuLayout title="관리자" menu={menu}>{children}</SideMenuLayout>
)

export default AdminLayout
