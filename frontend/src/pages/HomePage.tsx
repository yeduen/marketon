import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { IonPage } from '@ionic/react'
import { productsApi, type Product } from '@/api/products'
import ProductCard from '@/components/ProductCard'
import PageContent from '@/components/PageContent'
import WebNavigation from '@/components/WebNavigation'
import { useAuth } from '@/contexts/AuthContext'
import { useCategories } from '@/contexts/CategoriesContext'
import { useLoginModal } from '@/contexts/LoginModalContext'
import { categoryStyle } from '@/utils/color'
import './HomePage.css'

const NEW_SIZE = 10

const HomePage: React.FC = () => {
  const { categories, status: categoriesStatus } = useCategories()
  const { state } = useAuth()
  const { openRegister } = useLoginModal()
  const [products, setProducts] = useState<Product[]>([])
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [reloadCount, setReloadCount] = useState(0)

  useEffect(() => {
    let cancelled = false
    setStatus('loading')
    productsApi.list({ page_size: NEW_SIZE, ordering: '-created_at', is_active: true })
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

  return (
    <IonPage>
      <WebNavigation />

      <PageContent>
        <div className="home">
          {!(categoriesStatus === 'error' || (categoriesStatus === 'ready' && categories.length === 0)) && (
            <nav className="home-bands" aria-label="카테고리">
              {categories.map((category) => (
                <Link
                  key={category.id}
                  to={`/categories/${encodeURIComponent(category.name)}`}
                  style={categoryStyle(category.color)}
                >
                  <span className="season-circle" aria-hidden="true">{category.emoji || '🌱'}</span>
                  <strong className="title-font">{category.name}</strong>
                  <small>{category.description}</small>
                </Link>
              ))}
            </nav>
          )}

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

          {(status === 'loading' || products.length > 0) && (
            <section className="home-new" aria-busy={status === 'loading'}>
              <h2>새로 올라온 상품</h2>
              <ul className="product-grid-list">
                {status === 'loading' && products.length === 0
                  ? Array.from({ length: 5 }, (_, index) => <li key={index} className="home-new__empty" />)
                  : products.map(product => <li key={product.id}><ProductCard product={product} /></li>)}
              </ul>
            </section>
          )}

          <section className="home-story">
            <div>
              <blockquote className="title-font">10살 때부터 밭에서 자랐습니다. 정직하게 흘린 농부의 땀방울이 제값을 받는 세상을 만들고 싶습니다.</blockquote>
              <p>마켓온을 만드는 농가의 아들</p>
              <Link to="/about">마켓온 이야기 읽기</Link>
            </div>
            {!state.isAuthenticated && (
              <div className="home-story__seller">
                <h2>직접 키운 농수산물을 팔아보세요</h2>
                <p>가격은 생산자가 정하고, 중개 수수료는 10% 하나입니다. 가입 후 관리자가 승인하면 상품을 올릴 수 있습니다.</p>
                <button type="button" className="home-button home-button--light" onClick={() => openRegister('seller')}>
                  판매자로 가입하기
                </button>
              </div>
            )}
          </section>
        </div>
      </PageContent>
    </IonPage>
  )
}

export default HomePage
