import { loadTossPayments } from '@tosspayments/tosspayments-sdk'
import type { PreparedPayment } from '@/api/payments'

/** 토스페이먼츠 결제창을 띄움. 인증을 마치면 /checkout/success, 실패하면 /checkout/fail로 이동함 */
export const openPaymentWindow = async (payment: PreparedPayment): Promise<void> => {
  const toss = await loadTossPayments(payment.client_key)
  await toss.payment({ customerKey: payment.customer_key }).requestPayment({
    method: 'CARD',
    amount: { currency: 'KRW', value: payment.amount },
    orderId: payment.order_id,
    orderName: payment.order_name,
    successUrl: `${window.location.origin}/checkout/success`,
    failUrl: `${window.location.origin}/checkout/fail`,
  })
}

export const PAYMENT_CANCELLED = '결제를 그만두었습니다. 장바구니는 그대로 있습니다.'

/** 결제창이 알려준 오류. 직접 닫은 것은 오류처럼 보이지 않게 함 */
export const describePaymentError = (code: string | null | undefined, message: string | null | undefined): string => {
  if (code === 'USER_CANCEL' || code === 'PAY_PROCESS_CANCELED') return PAYMENT_CANCELLED
  return `결제하지 못했습니다. ${message || '잠시 후 다시 시도해주세요.'}`
}
