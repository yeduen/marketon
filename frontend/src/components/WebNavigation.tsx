import React, { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { IonActionSheet, IonButton, IonHeader, IonIcon, IonSearchbar } from '@ionic/react'
import { cart, chevronDown, notifications, person } from 'ionicons/icons'
import { useAuth } from '@/contexts/AuthContext'
import { useCart } from '@/contexts/CartContext'
import { useCategories } from '@/contexts/CategoriesContext'
import { useLoginModal } from '@/contexts/LoginModalContext'
import { useNotifications } from '@/contexts/NotificationsContext'
import { categoryStyle } from '@/utils/color'
import { canSell, isAdmin } from '@/utils/roles'
import './WebNavigation.css'

const mainMenuItems = [
  { name: '홈', path: '/' },
  { name: '전체상품', path: '/products' },
  { name: '농부스토리', path: '/farmers' },
  { name: '이벤트', path: '/events' },
  { name: '고객지원', path: '/support' },
  { name: '회사소개', path: '/about' },
]

/** WebNavigation.css에서 계정 버튼을 숨기는 폭과 같은 값 */
const PHONE = '(max-width: 600px)'

const WebNavigation: React.FC = () => {
  const navigate = useNavigate()
  const isHome = useLocation().pathname === '/'
  const { state, logout } = useAuth()
  const { openLogin, openRegister } = useLoginModal()
  const { categories } = useCategories()
  const { unread } = useNotifications()
  const cartCount = useCart().cart?.items.length ?? 0
  const [searchQuery, setSearchQuery] = useState('')
  const [showCategories, setShowCategories] = useState(false)
  const [showAccount, setShowAccount] = useState(false)
  const guest = !state.isLoading && !state.isAuthenticated
  const name = `${state.user?.first_name || state.user?.username}님${state.user?.seller_requested ? ' (판매자 승인 대기)' : ''}`
  const accountMenu = [
    ...(canSell(state.user) ? [{ text: '판매자 센터', data: '/seller' }] : []),
    ...(isAdmin(state.user) ? [{ text: '관리자', data: '/admin' }] : []),
    { text: '마이페이지', data: '/my' },
  ]

  // 터치는 클릭으로, 마우스는 올리기만 해도 열리도록 구분
  const handleHover = (event: React.PointerEvent, open: boolean) => {
    if (event.pointerType === 'mouse') setShowCategories(open)
  }

  const handleCategoriesClick = (event: React.MouseEvent) => {
    // 마우스는 올릴 때 이미 열렸으므로, 눌러도 닫히지 않게 함
    const isMouse = (event.nativeEvent as PointerEvent).pointerType === 'mouse'
    setShowCategories(prev => isMouse || !prev)
  }

  const handleSearch = (event: React.FormEvent) => {
    event.preventDefault()
    const query = searchQuery.trim()
    navigate(query ? `/products?search=${encodeURIComponent(query)}` : '/products')
  }

  // 휴대폰에서는 마이페이지, 판매자 센터, 로그아웃을 사람 버튼 하나에 모음
  const handlePerson = () => {
    if (!state.isAuthenticated) openLogin('/my')
    else if (window.matchMedia(PHONE).matches) setShowAccount(true)
    else navigate('/my')
  }

  const openCategory = (name: string) => {
    setShowCategories(false)
    navigate(`/categories/${encodeURIComponent(name)}`)
  }

  return (
    <IonHeader className={`web-nav${guest ? ' web-nav--guest' : ''}`}>
      {/* 상단: 로고, 검색, 아이콘 */}
      <div className="web-nav__top">
        <button type="button" className="web-nav__logo" onClick={() => navigate('/')}>
          <span aria-hidden="true">🌱</span> MarketOn
        </button>

        <form className="web-nav__search" role="search" onSubmit={handleSearch}>
          <IonSearchbar
            placeholder="농산물 검색"
            value={searchQuery}
            onIonInput={(e) => setSearchQuery(e.detail.value || '')}
          />
        </form>

        <div className="web-nav__icons">
          <IonButton fill="clear" aria-label={cartCount ? `장바구니, 상품 ${cartCount}개` : '장바구니'} onClick={() => navigate('/cart')}>
            <IonIcon icon={cart} slot="icon-only" />
            {cartCount > 0 && <span className="web-nav__badge">{cartCount}</span>}
          </IonButton>
          <IonButton
            className="web-nav__member"
            fill="clear"
            aria-label={unread ? `알림, 새 알림 ${unread}개` : '알림'}
            disabled={state.isLoading}
            onClick={() => state.isAuthenticated ? navigate('/my/notifications') : openLogin('/my/notifications')}
          >
            <IonIcon icon={notifications} slot="icon-only" />
            {unread > 0 && <span className="web-nav__badge">{unread > 99 ? '99+' : unread}</span>}
          </IonButton>
          <IonButton
            className="web-nav__member"
            fill="clear"
            aria-label="마이페이지"
            disabled={state.isLoading}
            onClick={handlePerson}
          >
            <IonIcon icon={person} slot="icon-only" />
          </IonButton>
          {guest && <IonButton className="web-nav__login" size="small" onClick={() => openLogin()}>로그인</IonButton>}
        </div>
      </div>

      {/* 하단: 카테고리, 메뉴, 로그인 */}
      <div className="web-nav__bottom">
        <div
          className="web-nav__categories"
          onPointerEnter={(e) => handleHover(e, true)}
          onPointerLeave={(e) => handleHover(e, false)}
        >
          <button
            type="button"
            className="web-nav__categories-button"
            aria-expanded={showCategories}
            onClick={handleCategoriesClick}
          >
            카테고리 <IonIcon icon={chevronDown} />
          </button>

          {showCategories && (
            <div className="web-nav__dropdown">
              {categories.map((category) => (
                <button type="button" key={category.id} onClick={() => openCategory(category.name)}>
                  <span className="web-nav__category-icon" style={categoryStyle(category.color)}>
                    {category.emoji}
                  </span>
                  <span>
                    <strong>{category.name}</strong>
                    <small>{category.description}</small>
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        <nav className="web-nav__menu">
          {mainMenuItems.map((item) => (
            <IonButton key={item.path} fill="clear" className={item.path === '/about' ? 'web-nav__about' : undefined} onClick={() => navigate(item.path)}>
              {item.name}
            </IonButton>
          ))}
        </nav>

        {/* 로그인 상태를 확인하는 동안에는 버튼이 깜빡이지 않도록 비워 둠 */}
        <div className="web-nav__actions">
          {!state.isLoading && (state.isAuthenticated ? (
            <>
              {accountMenu.map(({ text, data }) => (
                <IonButton key={data} size="small" onClick={() => navigate(data)}>{text}</IonButton>
              ))}
              <span>{name}</span>
              <IonButton fill="outline" size="small" onClick={logout}>로그아웃</IonButton>
            </>
          ) : (
            <>
              <IonButton fill="outline" size="small" onClick={() => openLogin()}>로그인</IonButton>
              <IonButton size="small" onClick={() => openRegister()}>회원가입</IonButton>
            </>
          ))}
        </div>
      </div>

      {/* 홈은 바로 아래에 같은 색의 카테고리 칸이 있으므로 띠를 넣지 않음 */}
      {!isHome && (
        <div className="web-nav__colors" aria-hidden="true">
          {categories.map(({ id, color }) => <span key={id} style={categoryStyle(color)} />)}
        </div>
      )}

      {/* 창이 완전히 닫힌 뒤에 옮겨 감. 닫히는 중에 화면이 바뀌면 창이 남을 수 있음 */}
      {state.isAuthenticated && (
        <IonActionSheet
          key={name}
          isOpen={showAccount}
          header={name}
          buttons={[...accountMenu, { text: '로그아웃', role: 'destructive' }, { text: '닫기', role: 'cancel' }]}
          onDidDismiss={({ detail }) => {
            setShowAccount(false)
            if (detail.role === 'destructive') logout()
            else if (detail.data) navigate(detail.data)
          }}
        />
      )}
    </IonHeader>
  )
}

export default WebNavigation
