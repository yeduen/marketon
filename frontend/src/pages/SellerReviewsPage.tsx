import React, { useCallback, useState } from 'react'
import { IonButton } from '@ionic/react'
import { reviewsApi, type Review } from '@/api/reviews'
import PagedList from '@/components/PagedList'
import ReplyForm from '@/components/ReplyForm'
import ReviewCard from '@/components/ReviewCard'
import SellerLayout from '@/components/SellerLayout'
import { useAuth } from '@/contexts/AuthContext'
import { usePagedList } from '@/hooks/usePagedList'
import { isAdmin } from '@/utils/roles'

const ReceivedReview: React.FC<{ review: Review; onReplied: (review: Review) => void; onDeleted: () => void }> = ({ review, onReplied, onDeleted }) => {
  const [writing, setWriting] = useState(false)

  return (
    <ReviewCard
      review={review}
      showProduct
      onDeleted={onDeleted}
      buttons={review.can_reply && !writing && (
        <IonButton size="small" fill={review.reply ? 'clear' : 'solid'} onClick={() => setWriting(true)}>
          {review.reply ? '답글 고치기' : '답글 쓰기'}
        </IonButton>
      )}
    >
      {writing && (
        <ReplyForm
          label="답글"
          text={review.reply}
          maxLength={1000}
          submitLabel="답글 올리기"
          onCancel={() => setWriting(false)}
          onSubmit={async (text) => {
            onReplied(await reviewsApi.reply(review.id, text))
            setWriting(false)
          }}
        />
      )}
    </ReviewCard>
  )
}

const Reviews: React.FC<{ waiting: boolean }> = ({ waiting }) => {
  const list = usePagedList(useCallback((page: number) => reviewsApi.received(page, waiting), [waiting]))

  return (
    <PagedList
      list={list}
      emptyText={waiting ? '답글을 기다리는 후기가 없습니다.' : '아직 달린 후기가 없습니다.'}
      render={review => <ReceivedReview key={review.id} review={review} onReplied={list.replace} onDeleted={list.reload} />}
    />
  )
}

/** 내 상품에 달린 후기를 보고 답글을 다는 화면. 관리자에게는 모든 후기가 보임 */
const SellerReviewsPage: React.FC = () => {
  const { state } = useAuth()
  const [waiting, setWaiting] = useState(false)

  return (
    <SellerLayout>
      <h1>{isAdmin(state.user) ? '전체 후기' : '후기'}</h1>
      <p>답글은 상품 화면에 후기와 함께 나옵니다. 거짓이거나 욕설이 담긴 후기는 1:1 문의로 알려주시면 관리자가 확인합니다.</p>
      <div className="seller__filters" role="group" aria-label="후기 고르기">
        <button type="button" aria-pressed={!waiting} onClick={() => setWaiting(false)}>전체</button>
        <button type="button" className="status--preparing" aria-pressed={waiting} onClick={() => setWaiting(true)}>답글 없음</button>
      </div>
      <Reviews key={String(waiting)} waiting={waiting} />
    </SellerLayout>
  )
}

export default SellerReviewsPage
