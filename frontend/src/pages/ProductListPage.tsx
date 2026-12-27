import React, { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { IonButton, IonContent, IonPage, IonSpinner } from '@ionic/react'
import { productsApi, type Product } from '@/api/products'
import ProductImage from '@/components/ProductImage'
import WebNavigation from '@/components/WebNavigation'
import { useAuth } from '@/contexts/AuthContext'
import { useCategories } from '@/contexts/CategoriesContext'
import { formatPrice } from '@/utils/format'
import { canSell } from '@/utils/roles'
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
  const { state } = useAuth()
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

  const title = category || (search ? `"${search}" 검색 결과` : '신선한 농수산물')

  return (
    <IonPage>
      <WebNavigation />

      <IonContent>
        <div className="product-list">
          <h1>{title}</h1>
          <p className="product-list__intro">직접 재배하는 농부님들이 전하는 맛있고 건강한 식재료</p>

          <div className="product-list__filters">
            <button type="button" className={category ? undefined : 'active'} onClick={() => navigate('/products')}>
              전체
            </button>
            {categories.map((item) => (
              <button
                type="button"
                key={item.id}
                className={item.name === category ? 'active' : undefined}
                onClick={() => navigate(`/categories/${encodeURIComponent(item.name)}`)}
              >
                {item.emoji} {item.name}
              </button>
            ))}
          </div>

          {canSell(state.user) && (
            <div className="product-list__add">
              <IonButton onClick={() => navigate(category ? `/products/new?category=${encodeURIComponent(category)}` : '/products/new')}>
                {category ? `${category}에 상품 등록` : '상품 등록'}
              </IonButton>
            </div>
          )}

          <div className="product-list__toolbar">
            <span>{status === 'ready' && `총 ${total}개의 상품`}</span>
            <select aria-label="정렬" value={ordering} onChange={(e) => setOrdering(e.target.value)}>
              {sortOptions.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </div>

          <div className="product-list__grid">
            {products.map((product) => (
              <Link key={product.id} to={`/products/${product.id}`} className="product-list__card">
                <ProductImage product={product} />
                <div>
                  <small>{product.category}</small>
                  <h2>{product.name}</h2>
                  <strong>{formatPrice(product.price)}</strong>
                  {product.stock === 0 && <span className="product-list__soldout">품절</span>}
                </div>
              </Link>
            ))}
          </div>

          <div className="product-list__status">
            {status === 'loading' && <IonSpinner name="crescent" />}
            {status === 'error' && (
              <>
                <p>상품을 불러오지 못했습니다.</p>
                <IonButton onClick={() => setReloadCount(prev => prev + 1)}>다시 시도</IonButton>
              </>
            )}
            {status === 'ready' && total === 0 && <p>등록된 상품이 없습니다.</p>}
            {status === 'ready' && products.length < total && (
              <IonButton fill="outline" onClick={() => setPage(prev => prev + 1)}>더 보기</IonButton>
            )}
          </div>
        </div>
      </IonContent>
    </IonPage>
  )
}

export default ProductListPage
