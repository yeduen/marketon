import React, { type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { questionsApi, type Question } from '@/api/questions'
import DeleteButton from '@/components/DeleteButton'
import './Review.css'

const formatDate = (value: string) => new Date(value).toLocaleDateString('ko-KR', { dateStyle: 'medium' })

interface QuestionCardProps {
  question: Question
  /** 상품 화면이 아닌 곳에서는 어느 상품인지 보여줌 */
  showProduct?: boolean
  onDeleted: () => void
  /** 삭제 옆에 놓을 버튼 */
  buttons?: ReactNode
  /** 답변을 쓰는 칸 */
  children?: ReactNode
}

/** 상품 문의 하나와 판매자의 답변 */
const QuestionCard: React.FC<QuestionCardProps> = ({ question, showProduct, onDeleted, buttons, children }) => (
  <article className="review">
    {showProduct && <h3><Link to={`/products/${question.product}`}>{question.product_name}</Link></h3>}
    <header>
      <strong className={`question__state status--${question.answered_at ? 'delivered' : 'preparing'}`}>
        {question.answered_at ? '답변 완료' : '답변 기다리는 중'}
      </strong>
      <small>{question.writer}, {formatDate(question.created_at)}{question.is_secret && ', 비밀글'}</small>
    </header>
    {question.is_hidden ? <p className="question__hidden">🔒 비밀글입니다. 쓴 사람과 판매자, 관리자만 볼 수 있습니다.</p> : <p>{question.body}</p>}
    {question.answer && (
      <div className="review__reply">
        <strong>판매자 답변</strong>
        <p>{question.answer}</p>
      </div>
    )}
    {(buttons || question.can_delete) && (
      <div className="review__buttons">
        {buttons}
        {question.can_delete && (
          <DeleteButton
            name="문의"
            message={`이 문의를 지울까요? ${question.answered_at ? '판매자의 답변도 함께 지워지고, ' : ''}되돌릴 수 없습니다.`}
            onDelete={async () => {
              await questionsApi.remove(question.id)
              onDeleted()
            }}
          />
        )}
      </div>
    )}
    {children}
  </article>
)

export default QuestionCard
