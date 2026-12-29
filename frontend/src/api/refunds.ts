import { httpClient } from './http'
import type { Order } from './orders'

export type RefundReason = 'damaged' | 'wrong' | 'missing'

/** 서버의 RefundRequest.Reason과 맞춤 */
export const refundReasons: { value: RefundReason; label: string }[] = [
  { value: 'damaged', label: '상했거나 깨졌어요' },
  { value: 'wrong', label: '다른 상품이 왔거나 양이 모자라요' },
  { value: 'missing', label: '상품이 오지 않았어요' },
]

export const MAX_REFUND_PHOTOS = 3

export interface RefundRequest {
  reason: RefundReason
  reason_label: string
  detail: string
  /** 사진 번호. 주소로 바로 열 수 없으므로 refundsApi.photo로 받아야 함 */
  photos: number[]
  status: 'requested' | 'approved' | 'rejected'
  status_label: string
  /** 판매자의 반대 의견 */
  opinion: string
  /** 관리자가 거절한 이유 */
  decision_reason: string
  created_at: string
  decided_at: string | null
  can_approve: boolean
  can_reject: boolean
}

/** 배송이 시작된 뒤의 환불. 응답은 모두 바뀐 주문임 */
export const refundsApi = {
  async request(order: number, reason: RefundReason, detail: string, photos: File[]): Promise<Order> {
    const data = new FormData()
    data.append('reason', reason)
    data.append('detail', detail)
    photos.forEach(photo => data.append('photos', photo))
    return (await httpClient.post(`/orders/${order}/refund/`, data, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 60000,
    })).data
  },

  async approve(order: number, amount: number): Promise<Order> {
    // 토스페이먼츠의 답을 기다리므로 기본 10초보다 오래 걸릴 수 있음
    return (await httpClient.post(`/orders/${order}/refund/approve/`, { amount }, { timeout: 30000 })).data
  },

  async reject(order: number, reason: string): Promise<Order> {
    return (await httpClient.post(`/orders/${order}/refund/reject/`, { reason })).data
  },

  async object(order: number, opinion: string): Promise<Order> {
    return (await httpClient.post(`/orders/${order}/refund/object/`, { opinion })).data
  },

  async photo(order: number, photo: number): Promise<Blob> {
    return (await httpClient.get(`/orders/${order}/refund/photos/${photo}/`, { responseType: 'blob' })).data
  },
}

export default refundsApi
