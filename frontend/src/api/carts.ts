import { httpClient } from './http'
import type { Product } from './products'

export interface CartItem {
  id: number
  product: Product
  quantity: number
  total_price: string
  /** 지금 주문할 수 없는 이유. 주문할 수 있으면 빈 문자열 */
  problem: string
}

/** 한 판매자의 상품들. 주문이 따로 나뉘므로 배송비도 판매자마다 붙음 */
export interface CartSeller {
  seller: string
  item_ids: number[]
  items_price: string
  shipping_fee: number
  free_shipping_over: number | null
}

export interface Cart {
  items: CartItem[]
  sellers: CartSeller[]
  shipping_fee: number
  /** 배송비를 더한 금액 */
  total_price: string
}

/** 담기·수량 변경·삭제도 모두 바뀐 장바구니 전체를 돌려받음 */
export const cartsApi = {
  async get(): Promise<Cart> {
    return (await httpClient.get('/carts/', { skipLoginRedirect: true })).data
  },

  async add(productId: number, quantity: number): Promise<Cart> {
    return (await httpClient.post('/carts/items/', { product_id: productId, quantity })).data
  },

  async update(itemId: number, quantity: number): Promise<Cart> {
    return (await httpClient.patch(`/carts/items/${itemId}/`, { quantity })).data
  },

  async remove(itemId: number): Promise<Cart> {
    return (await httpClient.delete(`/carts/items/${itemId}/`)).data
  },
}

export default cartsApi
