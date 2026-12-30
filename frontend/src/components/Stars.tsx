import React from 'react'
import './Review.css'

/** 별점. 4.5점이면 다섯 번째 별을 반만 칠함 */
const Stars: React.FC<{ rating: number }> = ({ rating }) => (
  <span className="stars" role="img" aria-label={`별점 5점 중 ${rating.toFixed(1).replace('.0', '')}점`}>
    <span style={{ width: `${rating * 20}%` }}>★★★★★</span>
  </span>
)

export default Stars
