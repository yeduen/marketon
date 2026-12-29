import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { IonButton, IonText } from '@ionic/react'
import type { Product } from '@/api/products'
import QuantityStepper from '@/components/QuantityStepper'
import { useAuth } from '@/contexts/AuthContext'
import { useCart } from '@/contexts/CartContext'
import { useLoginModal } from '@/contexts/LoginModalContext'
import { getErrorMessage } from '@/utils/errors'
import { formatPrice } from '@/utils/format'

/** 상품 화면에서 수량을 골라 장바구니에 담는 부분 */
const AddToCart: React.FC<{ product: Product }> = ({ product }) => {
  const { state } = useAuth()
  const { openLogin } = useLoginModal()
  const { add } = useCart()
  const [quantity, setQuantity] = useState(1)
  const [busy, setBusy] = useState(false)
  const [added, setAdded] = useState(false)
  const [error, setError] = useState('')

  if (!product.is_active || product.stock === 0) {
    return <IonButton expand="block" disabled>{product.is_active ? '품절' : '판매하지 않는 상품'}</IonButton>
  }

  const handleAdd = async () => {
    if (!state.isAuthenticated) {
      openLogin()
      return
    }
    setBusy(true)
    setAdded(false)
    setError('')
    try {
      await add(product.id, quantity)
      setAdded(true)
      setQuantity(1)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="product-detail__buy">
      <div>
        <QuantityStepper label={product.name} value={quantity} max={product.stock} disabled={busy} onChange={setQuantity} />
        <strong>{formatPrice(Number(product.price) * quantity)}</strong>
      </div>
      <IonButton expand="block" disabled={busy || state.isLoading} onClick={handleAdd}>장바구니에 담기</IonButton>
      {added && <p role="status">장바구니에 담았습니다. <Link to="/cart">장바구니 보기</Link></p>}
      {error && <IonText color="danger"><p role="alert">{error}</p></IonText>}
    </div>
  )
}

export default AddToCart
