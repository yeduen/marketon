import React from 'react'
import type { DetailBlockInfo } from '@/api/products'
import './DetailBlocks.css'

/** 판매자가 쌓은 글과 사진. 상품의 상세페이지와 농부스토리가 함께 씀 */
const DetailBlocks: React.FC<{ blocks: DetailBlockInfo[] }> = ({ blocks }) => (
  <div className="detail-blocks">
    {blocks.map(({ id, text, image_url }) => (image_url
      ? <img key={id} src={image_url} alt="" loading="lazy" />
      : <p key={id}>{text}</p>))}
  </div>
)

export default DetailBlocks
