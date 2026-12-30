import React, { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { IonButton, IonPage, IonSpinner } from '@ionic/react'
import { productsApi, type Product } from '@/api/products'
import AddToCart from '@/components/AddToCart'
import DeleteProductButton from '@/components/DeleteProductButton'
import ProductImage from '@/components/ProductImage'
import ProductQuestions from '@/components/ProductQuestions'
import ProductReviews from '@/components/ProductReviews'
import SellerCard from '@/components/SellerCard'
import Stars from '@/components/Stars'
import WishButton from '@/components/WishButton'
import PageContent from '@/components/PageContent'
import WebNavigation from '@/components/WebNavigation'
import { useCategoryLook } from '@/contexts/CategoriesContext'
import { categoryStyle } from '@/utils/color'
import { describeShipping, formatPrice } from '@/utils/format'
import './ProductDetailPage.css'

const ProductDetail: React.FC<{ product: Product; onChanged: () => void }> = ({ product, onChanged }) => {
  const navigate = useNavigate()
  const images = product.images || []
  const { color } = useCategoryLook(product.category)
  const [selectedUrl, setSelectedUrl] = useState<string | null>(null)

  return (
    <div className="product-detail" style={categoryStyle(color)}>
      <Link to={`/categories/${encodeURIComponent(product.category)}`} className="product-detail__category">{product.category}</Link>

      <div className="product-detail__main">
        <div className="product-detail__panel">
          <div className="product-detail__photo">
            <ProductImage product={product} src={selectedUrl} />
          </div>
          {images.length > 1 && (
            <div className="product-detail__thumbnails">
              {images.map((image, index) => (
                <button
                  type="button"
                  key={image.id}
                  aria-label={`사진 ${index + 1} 보기`}
                  onClick={() => setSelectedUrl(image.image_url)}
                >
                  <ProductImage product={product} src={image.image_url} />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="product-detail__info">
          {product.can_edit && (
            <div className="product-detail__manage">
              {!product.is_active && <strong>숨긴 상품</strong>}
              <IonButton size="small" fill="outline" onClick={() => navigate(`/products/${product.id}/edit`)}>수정</IonButton>
              <DeleteProductButton product={product} onDeleted={() => navigate('/seller/products', { replace: true })} />
            </div>
          )}
          <h1>{product.name}</h1>
          {product.rating !== null && (
            <button type="button" className="rating-link" onClick={() => document.getElementById('reviews')?.scrollIntoView({ behavior: 'smooth' })}>
              <Stars rating={product.rating} /> {product.rating.toFixed(1)}, 후기 {product.review_count}개 보기
            </button>
          )}
          <p className="product-detail__price title-font">{formatPrice(product.price)}</p>
          <p className="product-detail__seller">
            판매자 <Link to={`/sellers/${product.seller.id}`}>{product.seller.name}</Link>
            {product.seller.region && <span> {product.seller.region}</span>}
          </p>
          <p>배송비 {describeShipping(product)}</p>
          <p>{product.stock > 0 ? `재고 ${product.stock}개 남음` : '품절'}</p>
          <AddToCart product={product} />
          {product.is_active && <WishButton product={product} wide />}

          <h2>상품 설명</h2>
          <p className="product-detail__description">{product.description || '등록된 설명이 없습니다.'}</p>
        </div>
      </div>

      {!!product.detail?.length && (
        <section className="product-detail__page">
          <h2>상세 정보</h2>
          {product.detail.map(({ id, text, image_url }) => (image_url
            ? <img key={id} src={image_url} alt="" loading="lazy" />
            : <p key={id}>{text}</p>))}
        </section>
      )}

      <ProductReviews product={product} onChanged={onChanged} />

      <ProductQuestions product={product} />

      <section>
        <h2>판매자</h2>
        <SellerCard seller={product.seller} />
      </section>
    </div>
  )
}

const ProductDetailPage: React.FC = () => {
  const { id } = useParams()
  const [product, setProduct] = useState<Product | null>(null)
  const [error, setError] = useState('')
  const [reloadCount, setReloadCount] = useState(0)

  useEffect(() => {
    let cancelled = false
    setProduct(null)
    setError('')
    productsApi.detail(Number(id))
      .then((data) => {
        if (!cancelled) setProduct(data)
      })
      .catch((err: any) => {
        if (!cancelled) setError(err.response?.status === 404 ? '없는 상품입니다.' : '상품을 불러오지 못했습니다.')
      })
    return () => { cancelled = true }
  }, [id, reloadCount])

  return (
    <IonPage>
      <WebNavigation />
      <PageContent>
        {product ? (
          <ProductDetail
            key={product.id}
            product={product}
            onChanged={() => { productsApi.detail(product.id).then(setProduct).catch(() => {}) }}
          />
        ) : (
          <div className="product-detail__status">
            {error ? (
              <>
                <p>{error}</p>
                <IonButton onClick={() => setReloadCount(prev => prev + 1)}>다시 시도</IonButton>
                <p><Link to="/products">전체상품 보기</Link></p>
              </>
            ) : (
              <IonSpinner name="crescent" />
            )}
          </div>
        )}
      </PageContent>
    </IonPage>
  )
}

export default ProductDetailPage
