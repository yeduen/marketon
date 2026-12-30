import React, { type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { reviewsApi, type Review } from '@/api/reviews'
import DeleteButton from '@/components/DeleteButton'
import Stars from '@/components/Stars'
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
const ReviewCard: React.FC<ReviewCardProps> = ({ review, showProduct, onDeleted, buttons, children }) => (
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
    {(buttons || review.can_delete) && (
      <div className="review__buttons">
        {buttons}
        {review.can_delete && (
          <DeleteButton
            name="후기"
            message={`이 후기를 지울까요? ${review.reply ? '판매자의 답글도 함께 지워지고, ' : ''}되돌릴 수 없습니다.`}
            onDelete={async () => {
              await reviewsApi.remove(review.id)
              onDeleted()
            }}
          />
        )}
      </div>
    )}
    {children}
  </article>
)

export default ReviewCard
