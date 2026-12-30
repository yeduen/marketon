import React, { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { IonAlert, IonButton } from '@ionic/react'
import { reviewsApi, type Review } from '@/api/reviews'
import Stars from '@/components/Stars'
import { getErrorMessage } from '@/utils/errors'
import './Review.css'

const formatDate = (value: string) => new Date(value).toLocaleDateString('ko-KR', { dateStyle: 'medium' })

interface ReviewCardProps {
  review: Review
  /** 상품 화면이 아닌 곳에서는 어느 상품인지 보여줌 */
  showProduct?: boolean
  onDeleted: () => void
  /** 삭제 옆에 놓을 버튼 */
  buttons?: ReactNode
  /** 고치거나 답글을 쓰는 칸 */
  children?: ReactNode
}

/** 후기 하나와 판매자의 답글 */
const ReviewCard: React.FC<ReviewCardProps> = ({ review, showProduct, onDeleted, buttons, children }) => {
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const remove = async () => {
    setBusy(true)
    setError('')
    try {
      await reviewsApi.remove(review.id)
      onDeleted()
    } catch (err) {
      setError(getErrorMessage(err))
      setBusy(false)
    }
  }

  return (
    <article className="review">
      {showProduct && <h3><Link to={`/products/${review.product}`}>{review.product_name}</Link></h3>}
      <header>
        <Stars rating={review.rating} />
        <small>{review.writer}, {formatDate(review.created_at)}</small>
      </header>
      <p>{review.body}</p>
      {review.photos.length > 0 && (
        <div className="review__photos">
          {review.photos.map((url, index) => (
            <a key={url} href={url} target="_blank" rel="noopener noreferrer">
              <img src={url} alt={`후기 사진 ${index + 1} 크게 보기`} loading="lazy" />
            </a>
          ))}
        </div>
      )}
      {review.reply && (
        <div className="review__reply">
          <strong>판매자 답글</strong>
          <p>{review.reply}</p>
        </div>
      )}
      {error && <p role="alert" className="review__problem">{error}</p>}
      {(buttons || review.can_delete) && (
        <div className="review__buttons">
          {buttons}
          {review.can_delete && (
            <IonButton size="small" fill="clear" color="danger" disabled={busy} onClick={() => setAsking(true)}>지우기</IonButton>
          )}
        </div>
      )}
      {children}
      <IonAlert
        isOpen={asking}
        header="후기 지우기"
        message={`이 후기를 지울까요? ${review.reply ? '판매자의 답글도 함께 지워지고, ' : ''}되돌릴 수 없습니다.`}
        buttons={[{ text: '아니요', role: 'cancel' }, { text: '지우기', role: 'destructive' }]}
        onDidDismiss={({ detail }) => {
          setAsking(false)
          if (detail.role === 'destructive') remove()
        }}
      />
    </article>
  )
}

export default ReviewCard
