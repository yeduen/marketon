import React, { useState } from 'react'
import type { Product } from '@/api/products'
import './ProductImage.css'

interface ProductImageProps {
  product: Product
  src?: string | null
}

// 대표로 지정한 사진 → 첫 번째 사진 → 외부 사진 주소 → "사진 없음" 순서로 보여줌
const ProductImage: React.FC<ProductImageProps> = ({ product, src }) => {
  const uploaded = product.images?.find(image => image.is_main) || product.images?.[0]
  const url = src || uploaded?.image_url || product.image_url
  const [failedUrl, setFailedUrl] = useState('')

  if (!url || url === failedUrl) {
    return <div className="product-image product-image--empty">사진 없음</div>
  }
  return <img className="product-image" src={url} alt={product.name} loading="lazy" onError={() => setFailedUrl(url)} />
}

export default ProductImage
