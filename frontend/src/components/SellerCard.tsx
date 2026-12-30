import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { IonButton } from '@ionic/react'
import type { ProductSeller } from '@/api/products'
import { shopApi, type Seller } from '@/api/shop'
import SellerPhoto from '@/components/SellerPhoto'

/** 상품 화면 아래의 판매자 소개 */
const SellerCard: React.FC<{ seller: ProductSeller }> = ({ seller }) => {
  const navigate = useNavigate()
  const [more, setMore] = useState<Seller | null>(null)

  // 소개와 사진은 없어도 되는 것이라, 불러오지 못하면 이름과 지역만 보여줌
  useEffect(() => {
    let cancelled = false
    shopApi.seller(seller.id).then((data) => { if (!cancelled) setMore(data) }).catch(() => {})
    return () => { cancelled = true }
  }, [seller.id])

  return (
    <div className="seller-card">
      <SellerPhoto name={seller.name} photo={more?.photo} />
      <div>
        <strong>{seller.name}</strong>
        {seller.region && <p>{seller.region}</p>}
        {more?.intro && <p>{more.intro}</p>}
      </div>
      <IonButton fill="outline" onClick={() => navigate(`/sellers/${seller.id}`)}>이 판매자의 상품 보기</IonButton>
    </div>
  )
}

export default SellerCard
