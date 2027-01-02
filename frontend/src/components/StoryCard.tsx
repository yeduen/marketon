import React from 'react'
import type { StorySummary } from '@/api/stories'
import PostCard from '@/components/PostCard'

/** 농부스토리 한 편 */
const StoryCard: React.FC<{ story: StorySummary }> = ({ story: { seller, ...story } }) => (
  <PostCard
    id={story.id}
    to={`/farmers/${story.id}`}
    title={story.title}
    cover={story.cover}
    emoji="🌾"
    excerpt={story.excerpt}
    footer={seller.name + (seller.region && `, ${seller.region}`)}
  />
)

export default StoryCard
