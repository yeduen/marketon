import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { IonContent, IonPage } from '@ionic/react'
import '@fontsource/jua'
import { productsApi, type Product } from '@/api/products'
import ProductImage from '@/components/ProductImage'
import WebNavigation from '@/components/WebNavigation'
import { useAuth } from '@/contexts/AuthContext'
import { useCategories } from '@/contexts/CategoriesContext'
import { useLoginModal } from '@/contexts/LoginModalContext'
import { formatPrice } from '@/utils/format'
import './HomePage.css'

const STALL_SIZE = 5
const BOARD_SIZE = 8

const hasPhoto = (product: Product) => !!(product.images?.length || product.image_url)

const HomePage: React.FC = () => {
  const { categories } = useCategories()
  const { state } = useAuth()
  const { openRegister } = useLoginModal()
  const [products, setProducts] = useState<Product[]>([])
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [reloadCount, setReloadCount] = useState(0)

  useEffect(() => {
    let cancelled = false
    setStatus('loading')
    productsApi.list({ page_size: 20, ordering: '-created_at', is_active: true })
      .then((data) => {
        if (cancelled) return
        setProducts(data.results)
        setStatus('ready')
      })
      .catch(() => {
        if (!cancelled) setStatus('error')
      })
    return () => { cancelled = true }
  }, [reloadCount])

  // 좌판에는 사진이 있고 살 수 있는 새 상품을, 가격표에는 나머지를 보여줌
  const stall = products.filter(product => hasPhoto(product) && product.stock > 0).slice(0, STALL_SIZE)
  const board = products.filter(product => !stall.includes(product)).slice(0, BOARD_SIZE)

  return (
    <IonPage>
      <WebNavigation />

      <IonContent>
        <div className="home">
          <header className="home-intro">
            <h1>농부가 값을 매기는 시장</h1>
            <p>키운 사람이 직접 가격을 정하고, 여러 유통 단계 없이 소비자와 바로 만납니다.</p>
            <Link to="/products" className="home-button">전체상품 보기</Link>
          </header>

          {status === 'error' && (
            <div className="home-message" role="alert">
              <p>상품을 불러오지 못했습니다.</p>
              <button type="button" className="home-button" onClick={() => setReloadCount(prev => prev + 1)}>다시 시도</button>
            </div>
          )}
          {status === 'ready' && products.length === 0 && (
            <div className="home-message"><p>아직 올라온 상품이 없습니다. 곧 첫 상품을 만나보실 수 있습니다.</p></div>
          )}

          {(status === 'loading' || stall.length > 0) && (
            <section
              className={`home-stall ${stall.length === STALL_SIZE || status === 'loading' ? 'home-stall--full' : ''}`}
              aria-label="새로 올라온 상품"
              aria-busy={status === 'loading'}
            >
              {status === 'loading' && stall.length === 0
                ? Array.from({ length: STALL_SIZE }, (_, index) => <div key={index} className="home-stall__empty" />)
                : stall.map((product) => (
                  <Link key={product.id} to={`/products/${product.id}`}>
                    <ProductImage product={product} />
                    <span className="home-sign">
                      <span>{product.name}</span>
                      <strong>{formatPrice(product.price)}</strong>
                    </span>
                  </Link>
                ))}
            </section>
          )}

          {categories.length > 0 && (
            <nav className="home-categories" aria-label="카테고리">
              {categories.map((category) => (
                <Link key={category.id} to={`/categories/${encodeURIComponent(category.name)}`}>
                  <span aria-hidden="true">{category.emoji}</span>
                  {category.name}
                </Link>
              ))}
            </nav>
          )}

          {board.length > 0 && (
            <section className="home-board">
              <h2>이런 상품도 있어요</h2>
              <ul>
                {board.map((product) => (
                  <li key={product.id}>
                    <Link to={`/products/${product.id}`}>
                      <span>{product.name}</span>
                      <i aria-hidden="true" />
                      <strong>{product.stock > 0 ? formatPrice(product.price) : '품절'}</strong>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="home-story">
            <div>
              <blockquote>10살 때부터 밭에서 자랐습니다. 정직하게 흘린 농부의 땀방울이 제값을 받는 세상을 만들고 싶습니다.</blockquote>
              <p>마켓온을 만드는 농가의 아들</p>
              <Link to="/about">마켓온 이야기 읽기</Link>
            </div>
            {!state.isAuthenticated && (
              <div className="home-story__seller">
                <h2>직접 키운 농수산물을 팔아보세요</h2>
                <p>가격은 생산자가 정하고, 중개 수수료는 10% 하나입니다. 가입 후 관리자가 승인하면 상품을 올릴 수 있습니다.</p>
                <button type="button" className="home-button home-button--sign" onClick={() => openRegister('seller')}>
                  판매자로 가입하기
                </button>
              </div>
            )}
          </section>
        </div>
      </IonContent>
    </IonPage>
  )
}

export default HomePage
