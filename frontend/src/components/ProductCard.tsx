import React from 'react'
import { Link } from 'react-router-dom'
import type { Product } from '@/api/products'
import ProductImage from '@/components/ProductImage'
import WishButton from '@/components/WishButton'
import { useCategoryLook } from '@/contexts/CategoriesContext'
import { categoryStyle } from '@/utils/color'
import { formatPrice } from '@/utils/format'
import './ProductCard.css'

/** 홈과 상품 목록에 나오는 상품 한 칸. 바탕이 카테고리 색 */
const ProductCard: React.FC<{ product: Product }> = ({ product }) => {
  const { color } = useCategoryLook(product.category)
  return (
    <div className="product-card-box" style={categoryStyle(color)}>
      <Link to={`/products/${product.id}`} className="product-card">
        <ProductImage product={product} />
        <span>{product.name}</span>
        <strong>{formatPrice(product.price)}</strong>
        <small>{product.seller.name}</small>
        {product.rating !== null && <small>★ {product.rating.toFixed(1)} (후기 {product.review_count}개)</small>}
        {product.stock === 0 && <em>품절</em>}
      </Link>
      <WishButton product={product} />
    </div>
  )
}

export default ProductCard
