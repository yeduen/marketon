import React, { useEffect, useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { IonButton, IonInput, IonItem, IonLabel, IonPage, IonSpinner } from '@ionic/react'
import { authApi } from '@/api/auth'
import { paymentsApi, type PaymentRequest } from '@/api/payments'
import AddressFields from '@/components/AddressFields'
import { ConsentCheck } from '@/components/ConsentFields'
import FieldError from '@/components/FieldError'
import PageContent from '@/components/PageContent'
import WebNavigation from '@/components/WebNavigation'
import { useCart } from '@/contexts/CartContext'
import { getErrorMessage } from '@/utils/errors'
import { formatPhone, formatPrice } from '@/utils/format'
import { describePaymentError, openPaymentWindow } from '@/utils/tossPayments'
import './shop.css'

type Shipping = Omit<PaymentRequest, 'expected_total'>
type Errors = Partial<Record<keyof Shipping, string>>

const emptyShipping: Shipping = { recipient: '', phone: '', postal_code: '', address: '', address_detail: '', memo: '', agree_sharing: false }

const validate = (form: Shipping): Errors => {
  const errors: Errors = {}
  if (!form.recipient.trim()) errors.recipient = '받는 분 이름을 입력해주세요.'
  if (!/^01[016789]\d{7,8}$/.test(form.phone.replace(/[\s-]/g, ''))) errors.phone = '휴대폰번호를 정확히 입력해주세요.'
  if (!/^\d{5}$/.test(form.postal_code) || !form.address.trim()) errors.address = '주소 찾기로 주소를 입력해주세요.'
  if (!form.agree_sharing) errors.agree_sharing = '판매자에게 배송 정보를 제공하는 데 동의해주세요.'
  return errors
}

const CheckoutPage: React.FC = () => {
  const { cart, failed, reload } = useCart()
  const [form, setForm] = useState<Shipping | null>(null)
  const [errors, setErrors] = useState<Errors>({})
  const [formError, setFormError] = useState<string>(useLocation().state?.paymentError || '')
  const [busy, setBusy] = useState(false)

  // 가입할 때 적은 주소로 미리 채움. 불러오지 못하면 직접 입력하면 됨
  useEffect(() => {
    let cancelled = false
    authApi.getProfile()
      .then((profile) => {
        if (cancelled) return
        setForm({
          ...emptyShipping,
          recipient: profile.first_name || '',
          phone: formatPhone(profile.phone_number),
          postal_code: profile.postal_code,
          address: profile.address,
          address_detail: profile.address_detail,
        })
      })
      .catch(() => { if (!cancelled) setForm(emptyShipping) })
    return () => { cancelled = true }
  }, [])

  const change = (values: Partial<Shipping>) => {
    setForm(prev => ({ ...(prev || emptyShipping), ...values }))
    setErrors(prev => {
      const next = { ...prev }
      Object.keys(values).forEach(name => delete next[name as keyof Shipping])
      return next
    })
    setFormError('')
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (busy || !form || !cart) return

    const problems = validate(form)
    setErrors(problems)
    setFormError('')
    if (Object.keys(problems).length > 0) {
      setFormError('입력하지 않았거나 잘못된 칸이 있습니다.')
      return
    }

    setBusy(true)
    try {
      const payment = await paymentsApi.prepare({ ...form, expected_total: cart.total_price })
      try {
        // 인증을 마치면 다른 화면으로 넘어가므로, 여기로 돌아오는 것은 창을 닫았거나 실패했을 때뿐임
        await openPaymentWindow(payment)
      } catch (error: any) {
        setFormError(describePaymentError(error.code, error.code && error.message))
        setBusy(false)
      }
    } catch (error: any) {
      const data = error.response?.status === 400 ? error.response.data : {}
      const fromServer: Errors = {}
      ;(Object.keys(emptyShipping) as (keyof Shipping)[]).forEach((name) => {
        if (Array.isArray(data[name])) fromServer[name] = data[name].join(' ')
      })
      setErrors(fromServer)
      setFormError(Object.keys(fromServer).length > 0 ? '입력한 내용을 다시 확인해주세요.' : getErrorMessage(error))
      // 바뀐 가격이나 재고를 다시 보여줌
      await reload()
      setBusy(false)
    }
  }

  if (cart?.items.length === 0 && !busy) return <Navigate to="/cart" replace />

  return (
    <IonPage>
      <WebNavigation />
      <PageContent>
        <div className="shop">
          <div className="shop__title">
            <h1>주문하기</h1>
            <Link to="/cart">장바구니로</Link>
          </div>

          {failed && !cart ? (
            <div className="shop__empty">
              <p>장바구니를 불러오지 못했습니다.</p>
              <IonButton onClick={reload}>다시 시도</IonButton>
            </div>
          ) : !cart || !form ? (
            <div className="shop__empty"><IonSpinner name="crescent" /></div>
          ) : (
            <form onSubmit={handleSubmit} noValidate>
              <h2>주문할 상품</h2>
              {cart.items.map(({ id, product, quantity, total_price, problem }) => (
                <div key={id}>
                  <div className="shop__line">
                    <span>{product.name} {quantity}개</span>
                    <span>{formatPrice(total_price)}</span>
                  </div>
                  {problem && <strong className="shop__problem">{problem}</strong>}
                </div>
              ))}
              <div className="shop__line">
                <span>배송비{cart.sellers.length > 1 && ` (판매자 ${cart.sellers.length}명)`}</span>
                <span>{cart.shipping_fee ? formatPrice(cart.shipping_fee) : '무료'}</span>
              </div>

              <h2>받는 곳</h2>
              <IonItem>
                <IonLabel position="stacked">받는 분</IonLabel>
                <IonInput
                  type="text"
                  aria-label="받는 분"
                  autocomplete="name"
                  maxlength={50}
                  value={form.recipient}
                  onIonInput={e => change({ recipient: e.detail.value || '' })}
                  disabled={busy}
                />
              </IonItem>
              <FieldError message={errors.recipient} />
              <IonItem>
                <IonLabel position="stacked">휴대폰번호</IonLabel>
                <IonInput
                  type="tel"
                  aria-label="휴대폰번호"
                  autocomplete="tel-national"
                  maxlength={20}
                  value={form.phone}
                  onIonInput={e => change({ phone: e.detail.value || '' })}
                  placeholder="예: 010-1234-5678"
                  disabled={busy}
                />
              </IonItem>
              <FieldError message={errors.phone} />
              <AddressFields value={form} onChange={change} errors={errors} disabled={busy} />
              <IonItem>
                <IonLabel position="stacked">배송 메모</IonLabel>
                <IonInput
                  type="text"
                  aria-label="배송 메모"
                  maxlength={100}
                  value={form.memo}
                  onIonInput={e => change({ memo: e.detail.value || '' })}
                  placeholder="예: 문 앞에 놓아주세요 (없으면 비워두세요)"
                  disabled={busy}
                />
              </IonItem>
              <FieldError message={errors.memo} />

              <h2>개인정보 제공 동의</h2>
              <ConsentCheck
                label="판매자에게 배송 정보 제공"
                required
                checked={form.agree_sharing}
                onChange={agree_sharing => change({ agree_sharing })}
                error={errors.agree_sharing}
                disabled={busy}
              >
                <dl>
                  <dt>받는 곳</dt>
                  <dd>주문한 상품의 판매자: {cart.sellers.map(({ seller }) => seller).join(', ')}</dd>
                  <dt>제공하는 정보</dt>
                  <dd>받는 분 이름, 휴대폰번호, 주소, 배송 메모, 주문한 상품</dd>
                  <dt>쓰는 곳</dt>
                  <dd>배송, 상담, 취소와 환불</dd>
                  <dt>보관하는 기간</dt>
                  <dd>배송과 환불이 끝날 때까지. 법에서 정한 기간이 있으면 그 기간</dd>
                </dl>
                <p>동의하지 않을 수 있지만, 판매자가 직접 보내는 상품이라 동의하지 않으면 주문할 수 없습니다.</p>
              </ConsentCheck>

              <p className="shop__total"><span>합계</span><span>{formatPrice(cart.total_price)}</span></p>
              <p className="shop__notice">결제하기를 누르면 토스페이먼츠 결제창이 열립니다. 카드와 간편결제를 쓸 수 있습니다.</p>
              {formError && <p className="shop__problem" role="alert">{formError}</p>}
              <IonButton expand="block" type="submit" disabled={busy || cart.items.some(item => item.problem)}>
                {busy ? '결제하는 중...' : `${formatPrice(cart.total_price)} 결제하기`}
              </IonButton>
            </form>
          )}
        </div>
      </PageContent>
    </IonPage>
  )
}

export default CheckoutPage
