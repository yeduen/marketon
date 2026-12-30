import React, { useCallback, useEffect, useRef, useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { IonButton, IonPage, IonSpinner } from '@ionic/react'
import { paymentsApi } from '@/api/payments'
import PageContent from '@/components/PageContent'
import WebNavigation from '@/components/WebNavigation'
import { useCart } from '@/contexts/CartContext'
import { getErrorMessage } from '@/utils/errors'
import { describePaymentError } from '@/utils/tossPayments'
import './shop.css'

type Result = { state: 'checking' } | { state: 'unclear' | 'failed'; message: string }

/** 결제창에서 카드 인증을 마치고 돌아오는 화면. 여기서 승인해야 실제로 결제됨 */
export const PaymentSuccessPage: React.FC = () => {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const { reload } = useCart()
  const [result, setResult] = useState<Result>({ state: 'checking' })
  const started = useRef(false)

  const confirm = useCallback(async () => {
    setResult({ state: 'checking' })
    try {
      const orders = await paymentsApi.confirm(
        params.get('paymentKey') || '', params.get('orderId') || '', Number(params.get('amount')))
      reload()
      navigate('/my/orders', { replace: true, state: { placed: orders.length } })
    } catch (error: any) {
      const status = error.response?.status
      // 400과 404만 결제되지 않은 것이 확실함. 나머지는 이미 결제됐을 수도 있음
      const refused = status === 400 || status === 404
      setResult({
        state: refused ? 'failed' : 'unclear',
        message: status === 404 ? '결제 정보를 찾을 수 없습니다.' : getErrorMessage(error),
      })
      reload()
    }
  }, [params, navigate, reload])

  useEffect(() => {
    if (started.current) return
    started.current = true
    confirm()
  }, [confirm])

  return (
    <IonPage>
      <WebNavigation />
      <PageContent>
        <div className="shop">
          {result.state === 'checking' ? (
            <div className="shop__empty" role="status">
              <IonSpinner name="crescent" />
              <h1>결제를 확인하고 있습니다</h1>
              <p>잠시만 기다려주세요. 창을 닫지 마세요.</p>
            </div>
          ) : result.state === 'unclear' ? (
            <div className="shop__empty" role="alert">
              <h1>결제 결과를 아직 모릅니다</h1>
              <p>{result.message}</p>
              <IonButton onClick={confirm}>다시 확인</IonButton>
              <p><Link to="/my/orders">주문 내역 보기</Link></p>
            </div>
          ) : (
            <div className="shop__empty" role="alert">
              <h1>결제하지 못했습니다</h1>
              <p>{result.message}<br />돈은 나가지 않았고, 상품은 장바구니에 그대로 있습니다.</p>
              <IonButton onClick={() => navigate('/cart', { replace: true })}>장바구니로</IonButton>
            </div>
          )}
        </div>
      </PageContent>
    </IonPage>
  )
}

/** 결제창에서 그만두거나 인증에 실패하면 주문서로 되돌려 보냄 */
export const PaymentFailPage: React.FC = () => {
  const [params] = useSearchParams()
  return (
    <Navigate to="/checkout" replace state={{ paymentError: describePaymentError(params.get('code'), params.get('message')) }} />
  )
}
