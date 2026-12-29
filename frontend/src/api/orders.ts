import { httpClient } from './http'

export type OrderStatus = 'received' | 'preparing' | 'shipped' | 'delivered' | 'cancelled'

export interface OrderItem {
  id: number
  /** 상품이 삭제되면 null */
  product: number | null
  name: string
  price: string
  quantity: number
}

export interface Order {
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
  async list(page: number, received: boolean): Promise<OrderListResponse> {
    return (await httpClient.get(received ? '/orders/received/' : '/orders/', { params: { page } })).data
  },

  async cancel(id: number): Promise<Order> {
    return (await httpClient.post(`/orders/${id}/cancel/`)).data
  },

  async setStatus(id: number, status: OrderStatus): Promise<Order> {
    return (await httpClient.post(`/orders/${id}/status/`, { status })).data
  },
}

export default ordersApi
