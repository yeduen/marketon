import React, { type ReactNode } from 'react'
import { NavLink } from 'react-router-dom'
import { IonContent, IonPage } from '@ionic/react'
import WebNavigation from '@/components/WebNavigation'
import './SellerLayout.css'

const menu = [
  { name: '할 일', path: '/seller' },
  { name: '주문·배송', path: '/seller/orders' },
  { name: '상품 관리', path: '/seller/products' },
  { name: '상품 등록', path: '/seller/products/new' },
  { name: '배송비', path: '/seller/shipping' },
  { name: '정산', path: '/seller/settlement' },
]

/** 판매자 센터의 모든 화면이 함께 쓰는 틀. 왼쪽(휴대폰은 위쪽)에 판매자 메뉴를 보여줌 */
const SellerLayout: React.FC<{ children: ReactNode }> = ({ children }) => (
  <IonPage>
    <WebNavigation />
    <IonContent>
      <div className="seller">
        <nav className="seller__menu" aria-label="판매자 센터">
          <strong>판매자 센터</strong>
          {menu.map(({ name, path }) => <NavLink key={path} to={path} end>{name}</NavLink>)}
        </nav>
        <div className="seller__main">{children}</div>
      </div>
    </IonContent>
  </IonPage>
)

export default SellerLayout
