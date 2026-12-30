import React from 'react'
import './Seller.css'

/** 판매자 사진. 없으면 이름의 첫 글자를 보여줌 */
const SellerPhoto: React.FC<{ name: string; photo?: string | null }> = ({ name, photo }) => (
  <span className="seller-photo" aria-hidden="true">
    {photo ? <img src={photo} alt="" /> : <span className="title-font">{name.trim().charAt(0) || '🌱'}</span>}
  </span>
)

export default SellerPhoto
