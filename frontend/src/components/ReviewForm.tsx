import React, { useState } from 'react'
import { IonButton } from '@ionic/react'
import { MAX_REVIEW_PHOTOS, type Review, type ReviewText } from '@/api/reviews'
import PhotoPicker from '@/components/PhotoPicker'
import { getErrorMessage } from '@/utils/errors'
import './Inquiry.css'
import './Review.css'

const meanings = ['별로예요', '아쉬워요', '보통이에요', '좋아요', '아주 좋아요']

interface ReviewFormProps {
  /** 고칠 후기. 없으면 새로 씀 */
  review?: Review
  onSubmit: (text: ReviewText, photos: File[]) => Promise<void>
  onCancel: () => void
}

/** 별점과 글, 사진을 적는 칸 */
const ReviewForm: React.FC<ReviewFormProps> = ({ review, onSubmit, onCancel }) => {
  const [rating, setRating] = useState(review?.rating ?? 0)
  const [body, setBody] = useState(review?.body ?? '')
  const [photos, setPhotos] = useState<File[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (busy) return
    if (!rating || !body.trim()) {
      setError(rating ? '받아보니 어땠는지 적어주세요.' : '별점을 골라주세요.')
      return
    }
    setBusy(true)
    setError('')
    try {
      await onSubmit({ rating, body }, photos)
    } catch (err) {
      setError(getErrorMessage(err))
      setBusy(false)
    }
  }

  return (
    <form className="inquiry-form" onSubmit={submit} noValidate>
      <fieldset className="rating-input" disabled={busy}>
        <legend>별점</legend>
        {meanings.map((meaning, index) => (
          <label key={meaning} className={index < rating ? 'rating-input--on' : undefined}>
            <input
              type="radio"
              name="rating"
              value={index + 1}
              checked={rating === index + 1}
              onChange={() => { setRating(index + 1); setError('') }}
              aria-label={`${index + 1}점, ${meaning}`}
            />
            ★
          </label>
        ))}
        <span aria-hidden="true">{rating > 0 && `${rating}점, ${meanings[rating - 1]}`}</span>
      </fieldset>
      <label>
        후기
        <textarea
          rows={4}
          maxLength={1000}
          value={body}
          disabled={busy}
          placeholder="맛, 신선함, 포장은 어땠나요? 이름이나 전화번호는 적지 마세요."
          onChange={(e) => { setBody(e.target.value); setError('') }}
        />
      </label>
      {review ? review.photos.length > 0 && (
        <p><small>사진을 바꾸려면 후기를 지우고 다시 써주세요.</small></p>
      ) : (
        <>
          <PhotoPicker photos={photos} max={MAX_REVIEW_PHOTOS} disabled={busy} onChange={setPhotos} onProblem={setError} />
          <p><small>사진은 {MAX_REVIEW_PHOTOS}장까지 올릴 수 있고, 후기와 함께 누구나 볼 수 있습니다.</small></p>
        </>
      )}
      {error && <p role="alert">{error}</p>}
      <div className="inquiry-form__buttons">
        <IonButton size="small" type="button" fill="clear" color="medium" disabled={busy} onClick={onCancel}>닫기</IonButton>
        <IonButton size="small" type="submit" disabled={busy}>{busy ? '올리는 중...' : review ? '저장' : '후기 올리기'}</IonButton>
      </div>
    </form>
  )
}

export default ReviewForm
