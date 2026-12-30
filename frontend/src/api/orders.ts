import { httpClient } from './http'
import type { RefundRequest } from './refunds'

export type OrderStatus = 'received' | 'preparing' | 'shipped' | 'delivered' | 'cancelled'

/** 단계가 진행되는 순서대로 */
export const orderStatusLabels: Record<OrderStatus, string> = {
  received: '주문 접수',
  preparing: '상품 준비 중',
  shipped: '배송 중',
  delivered: '배송 완료',
  cancelled: '취소·환불',
}

/** 단계로 고르거나, 환불 신청을 확인해야 하는 주문만 고름 */
export type OrderFilter = OrderStatus | 'refund'

/** 서버의 Order.Courier와 맞춤 */
export const couriers = [
  { value: 'cj', label: 'CJ대한통운' },
  { value: 'epost', label: '우체국택배' },
  { value: 'hanjin', label: '한진택배' },
  { value: 'lotte', label: '롯데택배' },
  { value: 'logen', label: '로젠택배' },
  { value: 'direct', label: '직접 배송' },
]

export interface Tracking {
  courier: string
  /** 직접 배송이면 빈 문자열 */
  tracking_number: string
}

/** 단계별 주문 수와 확인 중인 환불 신청 수 */
export type OrderCounts = Record<OrderFilter, number>

/** 판매자에게는 품절된 상품과 답변을 기다리는 상품 문의의 수도 있음 */
export type OrderSummary = OrderCounts & { sold_out: number; questions: number }

export interface OrderItem {
  id: number
  /** 상품이 삭제되면 null */
  product: number | null
  name: string
  price: string
  quantity: number
  /** 지금 후기를 쓸 수 있는지. 산 사람에게만 true */
  can_review: boolean
}

export interface Order extends Tracking {
  id: number
  order_number: string
  status: OrderStatus
  status_label: string
  seller: string | null
  items: OrderItem[]
  shipping_fee: number
  /** 배송비를 더한 금액 */
  total_price: string
  recipient: string
  phone: string
  postal_code: string
  address: string
  address_detail: string
  memo: string
  courier_label: string
  /** 카드, 간편결제 등. 결제 기능이 생기기 전의 주문은 빈 문자열 */
  payment_method: string
  /** 산 사람에게만 있음 */
  receipt_url: string
  /** 돌려줄 돈이 없으면 null */
  refund_status: 'pending' | 'done' | null
  /** 일부만 환불했으면 total_price보다 적음 */
  refund_amount: number
  /** 배송이 시작된 뒤에 신청한 환불 */
  refund_request: RefundRequest | null
  can_request_refund: boolean
  created_at: string
  can_cancel: boolean
  /** 판매자와 관리자가 넘길 수 있는 다음 단계 */
  next_status: { value: OrderStatus; label: string } | null
}

export interface OrderListResponse {
  count: number
  results: Order[]
}

export const ordersApi = {
  /** received이면 나에게 들어온 주문(관리자는 전체), 아니면 내가 산 주문 */
  async list(page: number, received: boolean, status?: OrderFilter, order?: string): Promise<OrderListResponse> {
    return (await httpClient.get(received ? '/orders/received/' : '/orders/', { params: { page, status, order } })).data
  },

  async cancel(id: number): Promise<Order> {
    return (await httpClient.post(`/orders/${id}/cancel/`)).data
  },

  /** 배송 중으로 바꿀 때는 택배 정보가 필요함 */
  async setStatus(id: number, status: OrderStatus, tracking?: Tracking): Promise<Order> {
    return (await httpClient.post(`/orders/${id}/status/`, { status, ...tracking })).data
  },

  async setTracking(id: number, tracking: Tracking): Promise<Order> {
    return (await httpClient.post(`/orders/${id}/tracking/`, tracking)).data
  },

  /** 내가 산 주문의 단계별 수 */
  async mine(): Promise<OrderCounts> {
    return (await httpClient.get('/orders/mine/')).data
  },

  async summary(): Promise<OrderSummary> {
    return (await httpClient.get('/orders/summary/')).data
  },
}

export default ordersApi
