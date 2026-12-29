import { httpClient } from './http'

export type OrderStatus = 'received' | 'preparing' | 'shipped' | 'delivered' | 'cancelled'

/** 단계가 진행되는 순서대로 */
export const orderStatusLabels: Record<OrderStatus, string> = {
  received: '주문 접수',
  preparing: '상품 준비 중',
  shipped: '배송 중',
  delivered: '배송 완료',
  cancelled: '취소됨',
}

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

/** 단계별 주문 수와 품절된 상품 수 */
export type OrderSummary = Record<OrderStatus | 'sold_out', number>

export interface OrderItem {
  id: number
  /** 상품이 삭제되면 null */
  product: number | null
  name: string
  price: string
  quantity: number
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
  created_at: string
  can_cancel: boolean
  /** 판매자와 관리자가 넘길 수 있는 다음 단계 */
  next_status: { value: OrderStatus; label: string } | null
}

export interface OrderRequest {
  recipient: string
  phone: string
  postal_code: string
  address: string
  address_detail: string
  memo: string
  /** 화면에서 본 금액. 서버의 금액과 다르면 주문되지 않음 */
  expected_total: string
}

export interface OrderListResponse {
  count: number
  results: Order[]
}

export const ordersApi = {
  /** 장바구니에 담긴 것을 모두 주문함. 판매자마다 주문이 하나씩 만들어짐 */
  async create(data: OrderRequest): Promise<Order[]> {
    return (await httpClient.post('/orders/', data)).data
  },

  /** received이면 나에게 들어온 주문(관리자는 전체), 아니면 내가 산 주문 */
  async list(page: number, received: boolean, status?: OrderStatus): Promise<OrderListResponse> {
    return (await httpClient.get(received ? '/orders/received/' : '/orders/', { params: { page, status } })).data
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

  async summary(): Promise<OrderSummary> {
    return (await httpClient.get('/orders/summary/')).data
  },
}

export default ordersApi
