import React from 'react'
import { Link } from 'react-router-dom'
import { seasonStyle } from '@/utils/color'
import './Post.css'

interface PostCardProps {
  id: number
  to: string
  title: string
  /** 표지 사진. 없으면 excerpt를 크게 보여줌 */
  cover: string | null
  excerpt: string
  /** 맨 아래의 한 줄. 누가 썼는지나 기간 */
  footer: string
  label?: string
  /** 끝난 이벤트처럼 지난 것은 흐리게 */
  over?: boolean
}

/** 농부스토리와 이벤트 목록의 한 칸 */
const PostCard: React.FC<PostCardProps> = ({ id, to, title, cover, excerpt, footer, label, over }) => (
  <Link to={to} className={`post-card${over ? ' post-card--over' : ''}`} style={seasonStyle(id)}>
    {cover
      ? <img src={cover} alt="" loading="lazy" />
      : <span className="post-card__quote title-font" aria-hidden="true"><span>{excerpt}</span></span>}
    <span className="post-card__text">
      {label && <span className="post-card__label">{label}</span>}
      <strong className="title-font">{title}</strong>
      {cover && excerpt && <span className="post-card__excerpt">{excerpt}</span>}
      <small>{footer}</small>
    </span>
  </Link>
)

export default PostCard
