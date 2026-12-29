import React, { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { IonButton, IonContent, IonIcon, IonPage, IonSpinner } from '@ionic/react'
import { add } from 'ionicons/icons'
import { productsApi, type Product } from '@/api/products'
import DeleteProductButton from '@/components/DeleteProductButton'
import ProductImage from '@/components/ProductImage'
import WebNavigation from '@/components/WebNavigation'
import { useAuth } from '@/contexts/AuthContext'
import { formatPrice } from '@/utils/format'
import { isAdmin } from '@/utils/roles'
import './ProductFormPage.css'
import './ProductManagePage.css'

// 판매자는 자기 상품만, 관리자는 모든 상품을 관리하는 화면
const ProductManagePage: React.FC = () => {
  const navigate = useNavigate()
  const { state } = useAuth()
  const admin = isAdmin(state.user)

  const [products, setProducts] = useState<Product[]>([])
  const [total, setTotal] = useState(0)
  // 삭제하면 뒤 상품이 앞으로 당겨지므로, 페이지 대신 첫 페이지부터 다시 불러옴
  const [request, setRequest] = useState({ page: 1 })
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')

  useEffect(() => {
    let cancelled = false
    setStatus('loading')
    productsApi.list({ page: request.page, mine: !admin })
      .then((data) => {
        if (cancelled) return
        setProducts(prev => (request.page === 1 ? data.results : [...prev, ...data.results]))
        setTotal(data.count)
        setStatus('ready')
      })
      .catch(() => {
        if (!cancelled) setStatus('error')
      })
    return () => { cancelled = true }
  }, [request, admin])

  return (
    <IonPage>
      <WebNavigation />
      <IonContent>
        <div className="product-manage">
          <div className="product-manage__title">
            <h1>{admin ? '전체 상품 관리' : '내 상품 관리'} <small>{total}개</small></h1>
            <div>
            <IonButton fill="outline" onClick={() => navigate('/orders/received')}>{admin ? '전체 주문' : '들어온 주문'}</IonButton>
            <IonButton onClick={() => navigate('/products/new')}>
              <IonIcon icon={add} slot="start" /> 상품 등록
            </IonButton>
            </div>
          </div>

          <ul>
            {products.map((product) => (
              <li key={product.id}>
                <Link to={`/products/${product.id}`} className="product-manage__photo">
                  <ProductImage product={product} />
                </Link>
                <div className="product-manage__info">
                  <small>{product.category}{admin && product.created_by && ` · ${product.created_by}`}</small>
                  <Link to={`/products/${product.id}`}>{product.name}</Link>
                  <span>
                    {formatPrice(product.price)} · 재고 {product.stock}개
                    {!product.is_active && <strong> · 숨김</strong>}
                  </span>
                </div>
                <div className="product-manage__buttons">
                  <IonButton size="small" fill="outline" onClick={() => navigate(`/products/${product.id}/edit`)}>수정</IonButton>
                  <DeleteProductButton product={product} onDeleted={() => setRequest({ page: 1 })} />
                </div>
              </li>
            ))}
          </ul>

          {status === 'loading' && <IonSpinner name="crescent" />}
          {status === 'error' && (
            <>
              <p>상품을 불러오지 못했습니다.</p>
              <IonButton onClick={() => setRequest(prev => ({ ...prev }))}>다시 시도</IonButton>
            </>
          )}
          {status === 'ready' && total === 0 && <p>아직 등록한 상품이 없습니다.</p>}
          {status === 'ready' && products.length < total && (
            <IonButton fill="outline" onClick={() => setRequest(prev => ({ page: prev.page + 1 }))}>더 보기</IonButton>
          )}
        </div>
      </IonContent>
    </IonPage>
  )
}

export default ProductManagePage
