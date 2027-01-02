import React, { useEffect, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { IonButton, IonPage, IonSpinner } from '@ionic/react'
import { productsApi, type Product } from '@/api/products'
import ProductCard from '@/components/ProductCard'
import PageContent from '@/components/PageContent'
import WebNavigation from '@/components/WebNavigation'
import { useCategories } from '@/contexts/CategoriesContext'
import { categoryStyle } from '@/utils/color'
import './ProductListPage.css'

const sortOptions = [
  { value: '-created_at', label: '최신순' },
  { value: 'price', label: '가격 낮은순' },
  { value: '-price', label: '가격 높은순' },
]

// 전체상품(/products), 검색(/products?search=), 카테고리별 상품(/categories/:name)이 함께 쓰는 화면
const ProductListPage: React.FC = () => {
  const navigate = useNavigate()
  const { categories } = useCategories()
  const { name: category } = useParams()
  const [searchParams] = useSearchParams()
  const search = searchParams.get('search') || ''

  const [ordering, setOrdering] = useState('-created_at')
  const [products, setProducts] = useState<Product[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [reloadCount, setReloadCount] = useState(0)

  // 조건이 바뀌면 첫 페이지부터 다시 (이전 조건의 page로 요청하지 않도록 렌더 중에 초기화)
  const condition = JSON.stringify([category, search, ordering])
  const [loadedCondition, setLoadedCondition] = useState(condition)
  if (condition !== loadedCondition) {
    setLoadedCondition(condition)
    setPage(1)
    setProducts([])
    setStatus('loading')
  }

  useEffect(() => {
    let cancelled = false
    setStatus('loading')
    productsApi.list({ page, category, search, ordering, is_active: true })
      .then((data) => {
        if (cancelled) return
        setProducts(prev => (page === 1 ? data.results : [...prev, ...data.results]))
        setTotal(data.count)
        setStatus('ready')
      })
      .catch(() => {
        if (!cancelled) setStatus('error')
      })
    return () => { cancelled = true }
  }, [page, category, search, ordering, reloadCount])

  const look = categories.find(({ name }) => name === category)
  const title = category || (search ? `"${search}" 검색 결과` : '신선한 농수산물')

  return (
    <IonPage>
      <WebNavigation />

      <PageContent>
        <header className="page-banner" style={look && categoryStyle(look.color)}>
          {look && <span className="season-circle" aria-hidden="true">{look.emoji || '🌱'}</span>}
          <div>
            <h1>{title}</h1>
            <p>{look?.description || '직접 재배하는 농부님들이 전하는 맛있고 건강한 식재료'}</p>
          </div>
        </header>

        <div className="product-list">
          <div className="product-list__filters">
            <button type="button" className={category ? undefined : 'active'} onClick={() => navigate('/products')}>
              전체
            </button>
            {categories.map((item) => (
              <button
                type="button"
                key={item.id}
                className={item.name === category ? 'active' : undefined}
                style={categoryStyle(item.color)}
                onClick={() => navigate(`/categories/${encodeURIComponent(item.name)}`)}
              >
                {item.emoji} {item.name}
              </button>
            ))}
          </div>

          <div className="product-list__toolbar">
            <span>{status === 'ready' && `총 ${total}개의 상품`}</span>
            <select aria-label="정렬" value={ordering} onChange={(e) => setOrdering(e.target.value)}>
              {sortOptions.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </div>

          <ul className="product-grid-list">
            {products.map(product => <li key={product.id}><ProductCard product={product} /></li>)}
          </ul>

          <div className="product-list__status">
            {status === 'loading' && <IonSpinner name="crescent" />}
            {status === 'error' && (
              <>
                <p>상품을 불러오지 못했습니다.</p>
                <IonButton onClick={() => setReloadCount(prev => prev + 1)}>다시 시도</IonButton>
              </>
            )}
            {status === 'ready' && total === 0 && <p>{search ? '검색 결과가 없습니다. 다른 낱말로 찾아보세요.' : '아직 올라온 상품이 없습니다.'}</p>}
            {status === 'ready' && products.length < total && (
              <IonButton fill="outline" onClick={() => setPage(prev => prev + 1)}>더 보기</IonButton>
            )}
          </div>
        </div>
      </PageContent>
    </IonPage>
  )
}

export default ProductListPage
