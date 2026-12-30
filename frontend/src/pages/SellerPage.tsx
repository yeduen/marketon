import React, { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { IonButton, IonPage, IonSpinner } from '@ionic/react'
import { productsApi, type Product } from '@/api/products'
import { shopApi, type Seller } from '@/api/shop'
import PageContent from '@/components/PageContent'
import ProductCard from '@/components/ProductCard'
import SellerPhoto from '@/components/SellerPhoto'
import WebNavigation from '@/components/WebNavigation'
import './ProductListPage.css'

/** 판매자 한 사람의 소개와 판매 중인 상품 */
const SellerShop: React.FC<{ id: number }> = ({ id }) => {
  const [seller, setSeller] = useState<Seller | null>(null)
  const [products, setProducts] = useState<Product[]>([])
  const [total, setTotal] = useState(0)
  const [request, setRequest] = useState({ page: 1 })
  const [status, setStatus] = useState<'loading' | 'ready' | 'error' | 'missing'>('loading')

  useEffect(() => {
    let cancelled = false
    setStatus('loading')
    Promise.all([shopApi.seller(id), productsApi.list({ page: request.page, seller: id, is_active: true })])
      .then(([shop, data]) => {
        if (cancelled) return
        setSeller(shop)
        setProducts(prev => (request.page === 1 ? data.results : [...prev, ...data.results]))
        setTotal(data.count)
        setStatus('ready')
      })
      .catch((err: any) => {
        if (!cancelled) setStatus(err.response?.status === 404 ? 'missing' : 'error')
      })
    return () => { cancelled = true }
  }, [id, request])

  return (
    <>
      {seller && (
        <header className="page-banner">
          <SellerPhoto name={seller.name} photo={seller.photo} />
          <div>
            <h1>{seller.name}</h1>
            {seller.region && <p>{seller.region}</p>}
            {seller.intro && <p className="seller-page__intro">{seller.intro}</p>}
          </div>
        </header>
      )}
      <div className="product-list">
        {seller && <div className="product-list__toolbar"><span>판매 중인 상품 {total}개</span></div>}
        <ul className="product-grid-list">
          {products.map(product => <li key={product.id}><ProductCard product={product} /></li>)}
        </ul>
        <div className="product-list__status">
          {status === 'loading' && <IonSpinner name="crescent" />}
          {status === 'missing' && <><p>없는 판매자입니다.</p><Link to="/products">전체상품 보기</Link></>}
          {status === 'error' && (
            <>
              <p>판매자를 불러오지 못했습니다.</p>
              <IonButton onClick={() => setRequest(prev => ({ ...prev }))}>다시 시도</IonButton>
            </>
          )}
          {status === 'ready' && total === 0 && <p>지금 판매 중인 상품이 없습니다.</p>}
          {status === 'ready' && products.length < total && (
            <IonButton fill="outline" onClick={() => setRequest(({ page }) => ({ page: page + 1 }))}>더 보기</IonButton>
          )}
        </div>
      </div>
    </>
  )
}

const SellerPage: React.FC = () => {
  const { id } = useParams()
  return (
    <IonPage>
      <WebNavigation />
      <PageContent><SellerShop key={id} id={Number(id)} /></PageContent>
    </IonPage>
  )
}

export default SellerPage
