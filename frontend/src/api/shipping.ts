import { httpClient } from './http'

export interface ShippingSettings {
  /** 0이면 무료배송 */
  shipping_fee: number
  /** 상품 금액이 이 이상이면 무료배송. null이면 항상 배송비를 받음 */
  free_shipping_over: number | null
}

/** 판매자가 정하는 자기 배송비 */
export const shippingApi = {
  async get(): Promise<ShippingSettings> {
    return (await httpClient.get('/auth/shipping/')).data
  },

  async update(data: ShippingSettings): Promise<ShippingSettings> {
    return (await httpClient.patch('/auth/shipping/', data)).data
  },
}

export default shippingApi
