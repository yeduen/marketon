import React, { useCallback } from 'react'
import { Link } from 'react-router-dom'
import type { Product } from '@/api/products'
import { reviewsApi } from '@/api/reviews'
import PagedList from '@/components/PagedList'
import ReviewCard from '@/components/ReviewCard'
import Stars from '@/components/Stars'
import { usePagedList } from '@/hooks/usePagedList'

interface ProductReviewsProps {
  product: Product
  /** 후기를 지워 평균 별점이 바뀜 */
  onChanged: () => void
}

/** 상품 화면 아래의 후기 */
const ProductReviews: React.FC<ProductReviewsProps> = ({ product, onChanged }) => {
  const list = usePagedList(useCallback((page: number) => reviewsApi.ofProduct(product.id, page), [product.id]))

  return (
    <section id="reviews" className="reviews">
      <h2>상품 후기</h2>
      <div className="reviews__summary">
        {product.rating !== null && (
          <>
            <strong className="title-font">{product.rating.toFixed(1)}</strong>
            <Stars rating={product.rating} />
            <span>후기 {product.review_count}개</span>
          </>
        )}
        <small>배송받은 구매자만 쓸 수 있습니다. <Link to="/my/reviews">후기 쓰러 가기</Link></small>
      </div>
      <PagedList
        list={list}
        emptyText="아직 후기가 없습니다."
        render={review => (
          <ReviewCard key={review.id} review={review} onDeleted={() => { list.reload(); onChanged() }} />
        )}
      />
    </section>
  )
}

export default ProductReviews
