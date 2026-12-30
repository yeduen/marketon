import React from 'react'
import { Link } from 'react-router-dom'
import { wishesApi } from '@/api/wishes'
import MyLayout from '@/components/MyLayout'
import PagedList from '@/components/PagedList'
import ProductCard from '@/components/ProductCard'
import { usePagedList } from '@/hooks/usePagedList'

/** 찜한 상품. 하트를 다시 눌러 빼도, 잘못 눌렀을 때 되돌릴 수 있게 화면을 나갈 때까지는 남겨 둠 */
const MyWishesPage: React.FC = () => {
  const list = usePagedList(wishesApi.list)

  return (
    <MyLayout>
      <h1>찜한 상품</h1>
      <p>상품의 하트를 누르면 여기에 모입니다. 다시 누르면 빠집니다. <Link to="/products">전체상품 보기</Link></p>
      <PagedList
        list={list}
        emptyText="아직 찜한 상품이 없습니다."
        wrap={items => <ul className="product-grid-list">{items}</ul>}
        render={product => <li key={product.id}><ProductCard product={product} /></li>}
      />
    </MyLayout>
  )
}

export default MyWishesPage
