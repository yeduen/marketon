import React from 'react'
import { useNavigate } from 'react-router-dom'
import { IonButton, IonContent, IonPage } from '@ionic/react'
import WebNavigation from '@/components/WebNavigation'
import { useAuth } from '@/contexts/AuthContext'
import { useCart } from '@/contexts/CartContext'
import { canSell, isAdmin } from '@/utils/roles'
import './shop.css'

const DashboardPage: React.FC = () => {
  const navigate = useNavigate()
  const { state: { user } } = useAuth()
  const { cart } = useCart()
  if (!user) return null

  const links = [
    { label: '주문 내역', path: '/orders' },
    { label: `장바구니${cart?.items.length ? ` (${cart.items.length})` : ''}`, path: '/cart' },
    ...(canSell(user) ? [
      { label: isAdmin(user) ? '전체 주문' : '들어온 주문', path: '/orders/received' },
      { label: '상품 관리', path: '/products/manage' },
    ] : []),
    ...(isAdmin(user) ? [{ label: '관리자 화면', path: '/admin' }] : []),
  ]

  return (
    <IonPage>
      <WebNavigation />
      <IonContent>
        <div className="shop">
          <h1>내 정보</h1>
          <p><strong>{user.first_name || user.username}</strong>님<br />{user.email}</p>
          {links.map(({ label, path }) => (
            <IonButton key={path} expand="block" fill="outline" onClick={() => navigate(path)}>{label}</IonButton>
          ))}
        </div>
      </IonContent>
    </IonPage>
  )
}

export default DashboardPage
