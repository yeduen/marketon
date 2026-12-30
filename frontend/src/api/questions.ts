import type { Page } from '@/hooks/usePagedList'
import { httpClient } from './http'

/** 상품을 보고 판매자에게 묻는 문의. 마켓온에 묻는 1:1 문의는 support.ts */
export interface Question {
  id: number
  product: number
  product_name: string
  /** 아이디의 앞 두 글자만 보임 */
  writer: string
  /** 읽을 수 없는 비밀글이면 빈 문자열 */
  body: string
  is_secret: boolean
  /** 지금 보는 사람이 읽을 수 없는 비밀글 */
  is_hidden: boolean
  /** 아직 답변이 없거나 읽을 수 없으면 빈 문자열 */
  answer: string
  answered_at: string | null
  created_at: string
  can_answer: boolean
  can_delete: boolean
}

export const questionsApi = {
  async ofProduct(product: number, page: number): Promise<Page<Question>> {
    return (await httpClient.get('/questions/', { params: { product, page } })).data
  },

  /** 내가 남긴 문의 */
  async mine(page: number): Promise<Page<Question>> {
    return (await httpClient.get('/questions/mine/', { params: { page } })).data
  },

  /** 내 상품에 달린 문의 (관리자는 전체) */
  async received(page: number, waiting: boolean): Promise<Page<Question>> {
    return (await httpClient.get('/questions/received/', { params: { page, waiting } })).data
  },

  async ask(product: number, body: string, is_secret: boolean): Promise<Question> {
    return (await httpClient.post('/questions/', { product, body, is_secret })).data
  },

  async remove(id: number): Promise<void> {
    await httpClient.delete(`/questions/${id}/`)
  },

  async answer(id: number, answer: string): Promise<Question> {
    return (await httpClient.post(`/questions/${id}/answer/`, { answer })).data
  },
}

export default questionsApi
