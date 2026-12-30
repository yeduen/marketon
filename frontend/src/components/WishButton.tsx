import React, { useState } from 'react'
import { IonButton, IonIcon } from '@ionic/react'
import { heart, heartOutline } from 'ionicons/icons'
import type { Product } from '@/api/products'
import { useAuth } from '@/contexts/AuthContext'
import { useLoginModal } from '@/contexts/LoginModalContext'
import { useWishes } from '@/contexts/WishesContext'
import './ProductCard.css'

interface WishButtonProps {
  product: Product
  /** 상품 화면에서는 글자가 있는 넓은 버튼, 없으면 카드 위의 하트 */
  wide?: boolean
}

const WishButton: React.FC<WishButtonProps> = ({ product, wide }) => {
  const { state } = useAuth()
  const { openLogin } = useLoginModal()
  const { wished, setWished } = useWishes()
  const [busy, setBusy] = useState(false)
  const on = !!wished?.has(product.id)

  const toggle = async () => {
    if (!state.isAuthenticated) {
      openLogin()
      return
    }
    // 빠르게 두 번 누르면 요청의 순서가 바뀔 수 있어 앞의 것이 끝난 뒤에 받음
    if (busy) return
    setBusy(true)
    await setWished(product.id, !on)
    setBusy(false)
  }

  if (wide) {
    return (
      <IonButton expand="block" fill="outline" className="wish-wide" disabled={state.isLoading} onClick={toggle}>
        <IonIcon slot="start" icon={on ? heart : heartOutline} />
        {on ? '찜한 상품' : '찜하기'}
      </IonButton>
    )
  }

  return (
    <button type="button" className="wish" aria-pressed={on} aria-label={`${product.name} 찜하기`} disabled={state.isLoading} onClick={toggle}>
      <IonIcon icon={on ? heart : heartOutline} aria-hidden="true" />
    </button>
  )
}

export default WishButton
