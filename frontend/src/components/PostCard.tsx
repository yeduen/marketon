import React from 'react'
import { Link } from 'react-router-dom'
import { seasonStyle } from '@/utils/color'
import './Post.css'

interface PostCardProps {
  id: number
  to: string
  title: string
  /** 표지 사진. 없으면 emoji를 흰 동그라미에 담아 보여줌 */
  cover: string | null
  emoji: string
  excerpt: string
  /** 맨 아래의 한 줄. 누가 썼는지나 기간 */
  footer: string
  label?: string
  /** 끝난 이벤트처럼 지난 것은 흐리게 */
  over?: boolean
}

/** 농부스토리와 이벤트 목록의 한 칸 */
const PostCard: React.FC<PostCardProps> = ({ id, to, title, cover, emoji, excerpt, footer, label, over }) => (
  <Link to={to} className={`post-card${cover ? '' : ' post-card--plain'}${over ? ' post-card--over' : ''}`} style={seasonStyle(id)}>
    {cover
      ? <img src={cover} alt="" loading="lazy" />
      : <span className="post-card__picture" aria-hidden="true"><span className="season-circle">{emoji}</span></span>}
    <span className="post-card__text">
      {label && <span className="post-card__label">{label}</span>}
      <strong className="title-font">{title}</strong>
      {excerpt && <span className="post-card__excerpt">{excerpt}</span>}
      <small>{footer}</small>
    </span>
  </Link>
)

export default PostCard
