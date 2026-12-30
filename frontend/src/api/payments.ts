import { LEGAL_VERSION } from '@/legal/version'
import { httpClient } from './http'
import type { Order } from './orders'

export interface PaymentRequest {
  recipient: string
  phone: string
  postal_code: string
  address: string
  address_detail: string
  memo: string
  /** 판매자에게 배송 정보를 제공하는 데 동의했는지. 주문할 때마다 받음 */
  agree_sharing: boolean
  /** 화면에서 본 금액. 서버의 금액과 다르면 결제하지 않음 */
  expected_total: string
}

/** 결제창을 띄우는 데 필요한 값 */
export interface PreparedPayment {
  order_id: string
  amount: number
  order_name: string
  client_key: string
  customer_key: string
}

export const paymentsApi = {
  /** 결제창을 띄우기 전에 금액과 받는 곳을 서버에 적어 둠. 아직 주문된 것은 아님 */
  async prepare(data: PaymentRequest): Promise<PreparedPayment> {
    return (await httpClient.post('/payments/', { ...data, legal_version: LEGAL_VERSION })).data
  },

  /** 카드 인증을 마친 결제를 승인함. 판매자마다 주문이 하나씩 만들어지고, 여러 번 불러도 한 번만 결제됨 */
  async confirm(paymentKey: string, orderId: string, amount: number): Promise<Order[]> {
    return (await httpClient.post('/payments/confirm/', { payment_key: paymentKey, order_id: orderId, amount })).data
  },
}

export default paymentsApi
