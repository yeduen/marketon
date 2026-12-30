import React, { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { IonButton } from '@ionic/react'
import { reviewsApi, type Review } from '@/api/reviews'
import MyLayout from '@/components/MyLayout'
import PagedList from '@/components/PagedList'
import ReviewCard from '@/components/ReviewCard'
import ReviewForm from '@/components/ReviewForm'
import { usePagedList } from '@/hooks/usePagedList'

/** 내가 쓴 후기 하나. 고칠 수 있음 */
const MyReview: React.FC<{ review: Review; onEdited: (review: Review) => void; onDeleted: () => void }> = ({ review, onEdited, onDeleted }) => {
  const [editing, setEditing] = useState(false)

  return (
    <ReviewCard
      review={review}
      showProduct
      onDeleted={onDeleted}
      buttons={!editing && <IonButton size="small" fill="clear" onClick={() => setEditing(true)}>고치기</IonButton>}
    >
      {editing && (
        <ReviewForm
          review={review}
          onCancel={() => setEditing(false)}
          onSubmit={async (text) => {
            onEdited(await reviewsApi.edit(review.id, text))
            setEditing(false)
          }}
        />
      )}
    </ReviewCard>
  )
}

/** 후기를 쓰고, 쓴 후기를 고치거나 지우는 화면. 주소에 ?item=이 있으면 그 상품의 쓰는 칸을 열어 둠 */
const MyReviewsPage: React.FC = () => {
  const [searchParams] = useSearchParams()
  const [writing, setWriting] = useState<number | null>(Number(searchParams.get('item')) || null)
  const writable = usePagedList(reviewsApi.writable)
  const mine = usePagedList(reviewsApi.mine)

  const reload = () => {
    writable.reload()
    mine.reload()
  }

  return (
    <MyLayout>
      <h1>내 후기</h1>
      <h2>후기를 기다리는 상품</h2>
      <div className="review-todo">
        <PagedList
          list={writable}
          emptyText="지금 후기를 쓸 상품이 없습니다. 배송이 끝나면 여기에 나옵니다."
          render={item => (
            <article key={item.id}>
              <div>
                <div>
                  <Link to={`/products/${item.product}`}>{item.name}</Link>
                  <small>{new Date(item.ordered_at).toLocaleDateString('ko-KR', { dateStyle: 'medium' })} 주문, {item.quantity}개</small>
                </div>
                {writing !== item.id && <IonButton size="small" onClick={() => setWriting(item.id)}>후기 쓰기</IonButton>}
              </div>
              {writing === item.id && (
                <ReviewForm
                  onCancel={() => setWriting(null)}
                  onSubmit={async (text, photos) => {
                    await reviewsApi.write(item.id, text, photos)
                    setWriting(null)
                    reload()
                  }}
                />
              )}
            </article>
          )}
        />
      </div>
      <h2>내가 쓴 후기</h2>
      <PagedList
        list={mine}
        emptyText="아직 쓴 후기가 없습니다."
        render={review => <MyReview key={review.id} review={review} onEdited={mine.replace} onDeleted={reload} />}
      />
    </MyLayout>
  )
}

export default MyReviewsPage
