import React, { useEffect, useState, type ReactNode } from 'react'
import { IonButton, IonSpinner } from '@ionic/react'
import { shopApi, type Shop } from '@/api/shop'
import ShopForm from '@/components/ShopForm'
import { useAuth } from '@/contexts/AuthContext'

interface ShopNameFirstProps {
  /** 상점 이름이 왜 필요한지 */
  reason: string
  children: ReactNode
}

/** 누가 올렸는지 보여줄 수 있도록 상점 이름부터 정하게 함 (관리자는 '마켓온'으로 보임) */
const ShopNameFirst: React.FC<ShopNameFirstProps> = ({ reason, children }) => {
  const { state } = useAuth()
  const [shop, setShop] = useState<Shop | null>(null)
  const [failed, setFailed] = useState(false)

  const load = () => {
    setFailed(false)
    shopApi.get().then(setShop).catch(() => setFailed(true))
  }
  useEffect(load, [])

  if (state.user?.is_staff || shop?.shop_name) return <>{children}</>
  if (failed) {
    return (
      <div className="product-form__status">
        <p>상점 정보를 불러오지 못했습니다.</p>
        <IonButton onClick={load}>다시 시도</IonButton>
      </div>
    )
  }
  if (!shop) return <div className="product-form__status"><IonSpinner name="crescent" /></div>
  return (
    <>
      <h1>상점 이름을 먼저 정해주세요</h1>
      <p>{reason}</p>
      <ShopForm shop={shop} onSaved={setShop} />
    </>
  )
}

export default ShopNameFirst
