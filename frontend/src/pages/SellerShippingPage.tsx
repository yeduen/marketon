import React from 'react'
import SellerLayout from '@/components/SellerLayout'
import ShippingSettings from '@/components/ShippingSettings'

const SellerShippingPage: React.FC = () => (
  <SellerLayout>
    <h1>배송비</h1>
    <p>내 상품을 주문한 사람에게 받는 배송비입니다.</p>
    <ShippingSettings />
  </SellerLayout>
)

export default SellerShippingPage
