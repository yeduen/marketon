import React from 'react'
import AdminLayout from '@/components/AdminLayout'
import SellerManager from '@/components/SellerManager'

/** 관리자가 회원을 입점 판매자로 승인하거나 지정하는 화면 */
const AdminSellersPage: React.FC = () => <AdminLayout><SellerManager /></AdminLayout>

export default AdminSellersPage
