import React, { type ReactNode } from 'react'
import { NavLink } from 'react-router-dom'
import { IonContent, IonPage } from '@ionic/react'
import WebNavigation from '@/components/WebNavigation'
import './SideMenuLayout.css'

interface SideMenuLayoutProps {
  title: string
  menu: { name: string; path: string }[]
  children: ReactNode
}

/** 마이페이지와 판매자 센터가 함께 쓰는 틀. 왼쪽(휴대폰은 위쪽)에 메뉴를 보여줌 */
const SideMenuLayout: React.FC<SideMenuLayoutProps> = ({ title, menu, children }) => (
  <IonPage>
    <WebNavigation />
    <IonContent>
      <div className="seller">
        <nav className="seller__menu" aria-label={title}>
          <strong>{title}</strong>
          {menu.map(({ name, path }) => <NavLink key={path} to={path} end>{name}</NavLink>)}
        </nav>
        <div className="seller__main">{children}</div>
      </div>
    </IonContent>
  </IonPage>
)

export default SideMenuLayout
