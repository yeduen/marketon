import React, { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { IonButton, IonPage, IonSpinner } from '@ionic/react'
import { productsApi, type Product } from '@/api/products'
import { storiesApi, type Story } from '@/api/stories'
import DeleteButton from '@/components/DeleteButton'
import DetailBlocks from '@/components/DetailBlocks'
import PageContent from '@/components/PageContent'
import ProductCard from '@/components/ProductCard'
import SellerCard from '@/components/SellerCard'
import WebNavigation from '@/components/WebNavigation'
import { seasonStyle } from '@/utils/color'
import { formatDate } from '@/utils/format'
import '@/components/Story.css'
import './ProductListPage.css'

const PRODUCTS_SHOWN = 5

const StoryView: React.FC<{ story: Story }> = ({ story }) => {
  const navigate = useNavigate()
  const { seller } = story
  const [products, setProducts] = useState<Product[]>([])

  // 이야기를 읽는 데 꼭 필요하지는 않으므로, 불러오지 못하면 상품 칸을 보여주지 않음
  useEffect(() => {
    let cancelled = false
    productsApi.list({ seller: seller.id, is_active: true, page_size: PRODUCTS_SHOWN })
      .then((data) => { if (!cancelled) setProducts(data.results) })
      .catch(() => {})
    return () => { cancelled = true }
  }, [seller.id])

  return (
    <article>
      <header className="story__band" style={seasonStyle(story.id)}>
        <div>
          <h1>{story.title}</h1>
          <p>
            <Link to={`/sellers/${seller.id}`}>{seller.name}</Link>
            {seller.region && `, ${seller.region}`}
          </p>
          <p>{formatDate(story.created_at)}</p>
        </div>
      </header>
      <div className="story__body">
        {(story.can_edit || story.can_delete) && (
          <div className="story__manage">
            {story.can_edit && <IonButton size="small" fill="outline" onClick={() => navigate(`/seller/stories/${story.id}/edit`)}>고치기</IonButton>}
            <DeleteButton
              name="이야기"
              message="이 이야기를 지울까요? 사진도 함께 지워지고, 되돌릴 수 없습니다."
              onDelete={async () => {
                await storiesApi.remove(story.id)
                navigate(story.can_edit ? '/seller/stories' : '/farmers', { replace: true })
              }}
            />
          </div>
        )}
        <DetailBlocks blocks={story.body} />
      </div>
      <div className="story__after">
        <h2>이야기를 쓴 농부</h2>
        <SellerCard seller={seller} />
        {products.length > 0 && (
          <>
            <h2>이 농부가 키운 상품</h2>
            <ul className="product-grid-list">
              {products.map(product => <li key={product.id}><ProductCard product={product} /></li>)}
            </ul>
          </>
        )}
        <p><Link to="/farmers">다른 농부의 이야기 보기</Link></p>
      </div>
    </article>
  )
}

const StoryPage: React.FC = () => {
  const { id } = useParams()
  const [story, setStory] = useState<Story | null>(null)
  const [error, setError] = useState('')
  const [reloadCount, setReloadCount] = useState(0)

  useEffect(() => {
    let cancelled = false
    setStory(null)
    setError('')
    storiesApi.detail(Number(id))
      .then((data) => { if (!cancelled) setStory(data) })
      .catch((err: any) => {
        if (!cancelled) setError(err.response?.status === 404 ? '없는 이야기입니다.' : '이야기를 불러오지 못했습니다.')
      })
    return () => { cancelled = true }
  }, [id, reloadCount])

  return (
    <IonPage>
      <WebNavigation />
      <PageContent>
        {story ? <StoryView key={story.id} story={story} /> : (
          <div className="product-list__status">
            {error ? (
              <>
                <p>{error}</p>
                <IonButton onClick={() => setReloadCount(prev => prev + 1)}>다시 시도</IonButton>
                <p><Link to="/farmers">농부스토리 보기</Link></p>
              </>
            ) : <IonSpinner name="crescent" />}
          </div>
        )}
      </PageContent>
    </IonPage>
  )
}

export default StoryPage
