import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { IonButton, IonSpinner } from '@ionic/react'
import { shopApi, type Shop } from '@/api/shop'
import SellerLayout from '@/components/SellerLayout'
import ShopForm from '@/components/ShopForm'

/** 판매자 센터의 상점 정보 */
const SellerShopPage: React.FC = () => {
  const [shop, setShop] = useState<Shop | null>(null)
  const [failed, setFailed] = useState(false)

  const load = () => {
    setFailed(false)
    shopApi.get().then(setShop).catch(() => setFailed(true))
  }
  useEffect(load, [])

  return (
    <SellerLayout>
      <h1>상점 정보</h1>
      <p>
        구매자가 상품을 볼 때 누가 파는지 알 수 있게 보여줍니다.
        {shop?.shop_name && <> <Link to={`/sellers/${shop.id}`}>구매자에게 보이는 화면</Link></>}
      </p>
      {failed && (
        <>
          <p>상점 정보를 불러오지 못했습니다.</p>
          <IonButton onClick={load}>다시 시도</IonButton>
        </>
      )}
      {!failed && !shop && <IonSpinner name="crescent" />}
      {shop && <ShopForm shop={shop} onSaved={setShop} />}
    </SellerLayout>
  )
}

export default SellerShopPage
