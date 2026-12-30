import React, { type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { Inquiry } from '@/api/support'
import './Inquiry.css'

const formatTime = (value: string) => new Date(value).toLocaleString('ko-KR', { dateStyle: 'medium', timeStyle: 'short' })

interface InquiryCardProps {
  inquiry: Inquiry
  /** 주문번호를 누르면 열리는 화면 */
  orderPath: '/my/orders' | '/seller/orders'
  /** 답변을 쓰는 칸 등 아래에 덧붙일 것 */
  children?: ReactNode
}

/** 문의 하나와 그 답변 */
const InquiryCard: React.FC<InquiryCardProps> = ({ inquiry, orderPath, children }) => (
  <article className={`inquiry status--${inquiry.answered_at ? 'delivered' : 'preparing'}`}>
    <header>
      <strong className="title-font">{inquiry.kind_label}</strong>
      <span>{inquiry.answered_at ? '답변 완료' : '답변 기다리는 중'}</span>
    </header>
    <small>
      {inquiry.member && `${inquiry.member}, `}{formatTime(inquiry.created_at)}
      {inquiry.order && <> 주문 <Link to={`${orderPath}?order=${inquiry.order}`}>{inquiry.order}</Link></>}
    </small>
    <p>{inquiry.body}</p>
    {inquiry.answer && (
      <div className="inquiry__answer">
        <strong>마켓온 답변</strong>
        <p>{inquiry.answer}</p>
        {inquiry.answered_at && <small>{formatTime(inquiry.answered_at)}</small>}
      </div>
    )}
    {children}
  </article>
)

export default InquiryCard
