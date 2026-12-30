import React from 'react'
import { Link } from 'react-router-dom'
import type { StorySummary } from '@/api/stories'
import { seasonStyle } from '@/utils/color'
import './Story.css'

/** 농부스토리 한 편. 사진이 없으면 첫 글을 크게 보여줌 */
const StoryCard: React.FC<{ story: StorySummary }> = ({ story }) => (
  <Link to={`/farmers/${story.id}`} className="story-card" style={seasonStyle(story.id)}>
    {story.cover
      ? <img src={story.cover} alt="" loading="lazy" />
      : <span className="story-card__quote title-font" aria-hidden="true"><span>{story.excerpt}</span></span>}
    <span className="story-card__text">
      <strong className="title-font">{story.title}</strong>
      {story.cover && <span className="story-card__excerpt">{story.excerpt}</span>}
      <small>{story.seller.name}{story.seller.region && `, ${story.seller.region}`}</small>
    </span>
  </Link>
)

export default StoryCard
