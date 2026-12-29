import React, { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { IonButton, IonContent, IonPage, IonSpinner } from '@ionic/react'
import ProductImage from '@/components/ProductImage'
import QuantityStepper from '@/components/QuantityStepper'
import WebNavigation from '@/components/WebNavigation'
import { useCart } from '@/contexts/CartContext'
import { getErrorMessage } from '@/utils/errors'
import { formatPrice } from '@/utils/format'
import './shop.css'

const CartPage: React.FC = () => {
  const navigate = useNavigate()
  const { cart, failed, reload, update, remove } = useCart()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  // 담은 뒤에 가격이나 재고가 바뀌었을 수 있으므로 열 때마다 새로 확인
  useEffect(() => {
    reload()
  }, [reload])

  const run = async (action: () => Promise<void>) => {
    setBusy(true)
    setError('')
    try {
      await action()
    } catch (err) {
      const message = getErrorMessage(err)
      await reload()
      setError(message)
    } finally {
      setBusy(false)
    }
  }

  const blocked = cart?.items.some(item => item.problem)

  return (
    <IonPage>
      <WebNavigation />
      <IonContent>
        <div className="shop">
          <div className="shop__title">
            <h1>장바구니</h1>
            <Link to="/orders">주문 내역</Link>
          </div>

          {!cart && !failed && <div className="shop__empty"><IonSpinner name="crescent" /></div>}
          {failed && (
            <div className="shop__empty">
              <p>장바구니를 불러오지 못했습니다.</p>
              <IonButton onClick={reload}>다시 시도</IonButton>
            </div>
          )}

          {!failed && cart?.items.length === 0 && (
            <div className="shop__empty">
              <p>아직 담은 상품이 없습니다.</p>
              <IonButton onClick={() => navigate('/products')}>상품 보러 가기</IonButton>
            </div>
          )}

          {!failed && cart && cart.items.length > 0 && (
            <>
              <ul>
                {cart.items.map(({ id, product, quantity, total_price, problem }) => (
                  <li key={id} className="shop__item">
                    <Link to={`/products/${product.id}`} className="shop__photo"><ProductImage product={product} /></Link>
                    <div>
                      <Link to={`/products/${product.id}`} className="shop__name">{product.name}</Link>
                      <small>{formatPrice(product.price)}</small>
                      {problem && <strong className="shop__problem" role="alert">{problem}</strong>}
                    </div>
                    <QuantityStepper
                      label={product.name}
                      value={quantity}
                      max={product.is_active ? product.stock : 0}
                      disabled={busy || !product.is_active || product.stock === 0}
                      onChange={value => run(() => update(id, value))}
                    />
                    <div className="shop__amount">
                      {formatPrice(total_price)}
                      <IonButton size="small" fill="clear" color="medium" disabled={busy} onClick={() => run(() => remove(id))}>삭제</IonButton>
                    </div>
                  </li>
                ))}
              </ul>

              {error && <p className="shop__problem" role="alert">{error}</p>}
              <p className="shop__total"><span>합계</span><span>{formatPrice(cart.total_price)}</span></p>
              {blocked && <p className="shop__problem">주문할 수 없는 상품이 있습니다. 수량을 줄이거나 삭제해주세요.</p>}
              <IonButton expand="block" disabled={busy || blocked} onClick={() => navigate('/checkout')}>주문하기</IonButton>
            </>
          )}
        </div>
      </IonContent>
    </IonPage>
  )
}

export default CartPage
