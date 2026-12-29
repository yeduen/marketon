import React, { useState } from 'react'
import type { Product } from '@/api/products'
import { useCategoryLook } from '@/contexts/CategoriesContext'
import { categoryStyle } from '@/utils/color'
import './ProductImage.css'

interface ProductImageProps {
  product: Product
  src?: string | null
}

// 대표로 지정한 사진 → 첫 번째 사진 → 외부 사진 주소 → 카테고리 그림 순서로 보여줌
const ProductImage: React.FC<ProductImageProps> = ({ product, src }) => {
  const uploaded = product.images?.find(image => image.is_main) || product.images?.[0]
  const url = src || uploaded?.image_url || product.image_url
  const [failedUrl, setFailedUrl] = useState('')
  const { color, emoji } = useCategoryLook(product.category)

  if (!url || url === failedUrl) {
    return (
      <div className="product-image product-image--empty" role="img" aria-label="사진 없음" style={categoryStyle(color)}>
        <i aria-hidden="true">{emoji}</i>
      </div>
    )
  }
  return <img className="product-image" src={url} alt={product.name} loading="lazy" onError={() => setFailedUrl(url)} />
}

export default ProductImage
