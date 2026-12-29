import React, { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { IonButton, IonHeader, IonIcon, IonSearchbar } from '@ionic/react'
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

  const openCategory = (name: string) => {
    setShowCategories(false)
    navigate(`/categories/${encodeURIComponent(name)}`)
  }

  return (
    <IonHeader className="web-nav">
      {/* 상단: 로고, 검색, 아이콘 */}
      <div className="web-nav__top">
        <button type="button" className="web-nav__logo" onClick={() => navigate('/')}>
          <span aria-hidden="true">🌱</span> MarketOn
        </button>

        <form className="web-nav__search" role="search" onSubmit={handleSearch}>
          <IonSearchbar
            placeholder="농산물을 검색해보세요"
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
            fill="clear"
            aria-label={unread ? `알림, 새 알림 ${unread}개` : '알림'}
            disabled={state.isLoading}
            onClick={() => state.isAuthenticated ? navigate('/my/notifications') : openLogin('/my/notifications')}
          >
            <IonIcon icon={notifications} slot="icon-only" />
            {unread > 0 && <span className="web-nav__badge">{unread > 99 ? '99+' : unread}</span>}
          </IonButton>
          <IonButton
            fill="clear"
            aria-label="마이페이지"
            disabled={state.isLoading}
            onClick={() => state.isAuthenticated ? navigate('/my') : openLogin('/my')}
          >
            <IonIcon icon={person} slot="icon-only" />
          </IonButton>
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
            <IonButton key={item.path} fill="clear" onClick={() => navigate(item.path)}>
              {item.name}
            </IonButton>
          ))}
        </nav>

        {/* 로그인 상태를 확인하는 동안에는 버튼이 깜빡이지 않도록 비워 둠 */}
        <div className="web-nav__actions">
          {!state.isLoading && (state.isAuthenticated ? (
            <>
              {canSell(state.user) && (
                <IonButton size="small" onClick={() => navigate('/seller')}>판매자 센터</IonButton>
              )}
              {isAdmin(state.user) && (
                <IonButton size="small" onClick={() => navigate('/admin')}>관리자</IonButton>
              )}
              <IonButton size="small" onClick={() => navigate('/my')}>마이페이지</IonButton>
              <span>{state.user?.first_name || state.user?.username}님{state.user?.seller_requested && ' (판매자 승인 대기)'}</span>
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
    </IonHeader>
  )
}

export default WebNavigation
