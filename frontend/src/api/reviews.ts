import type { Page } from '@/hooks/usePagedList'
import { httpClient } from './http'

export const MAX_REVIEW_PHOTOS = 3

export interface Review {
  id: number
  product: number
  /** 샀을 때의 상품 이름 */
  product_name: string
  /** 아이디의 앞 두 글자만 보임 */
  writer: string
  rating: number
  body: string
  /** 사진 주소 */
  photos: string[]
  /** 판매자의 답글. 없으면 빈 문자열 */
  reply: string
  replied_at: string | null
  created_at: string
  can_edit: boolean
  can_delete: boolean
  can_reply: boolean
}

/** 아직 후기를 쓰지 않은, 배송받은 상품. id는 주문한 상품 한 줄의 번호 */
export interface WritableItem {
  id: number
  product: number
  name: string
  quantity: number
  ordered_at: string
}

export interface ReviewText {
  rating: number
  body: string
}

export const reviewsApi = {
  async ofProduct(product: number, page: number): Promise<Page<Review>> {
    return (await httpClient.get('/reviews/', { params: { product, page } })).data
  },

  /** 내가 쓴 후기 */
  async mine(page: number): Promise<Page<Review>> {
    return (await httpClient.get('/reviews/mine/', { params: { page } })).data
  },

  async writable(page: number): Promise<Page<WritableItem>> {
    return (await httpClient.get('/reviews/writable/', { params: { page } })).data
  },

  /** 내 상품에 달린 후기 (관리자는 전체) */
  async received(page: number, waiting: boolean): Promise<Page<Review>> {
    return (await httpClient.get('/reviews/received/', { params: { page, waiting } })).data
  },

  async write(orderItem: number, { rating, body }: ReviewText, photos: File[]): Promise<Review> {
    const data = new FormData()
    data.append('order_item', String(orderItem))
    data.append('rating', String(rating))
    data.append('body', body)
    photos.forEach(photo => data.append('photos', photo))
    return (await httpClient.post('/reviews/', data, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 60000,
    })).data
  },

  async edit(id: number, text: ReviewText): Promise<Review> {
    return (await httpClient.patch(`/reviews/${id}/`, text)).data
  },

  async remove(id: number): Promise<void> {
    await httpClient.delete(`/reviews/${id}/`)
  },

  async reply(id: number, reply: string): Promise<Review> {
    return (await httpClient.post(`/reviews/${id}/reply/`, { reply })).data
  },
}

export default reviewsApi
