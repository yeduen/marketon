import { httpClient } from './http'

/** 서버의 Inquiry.Kind와 맞춤 */
export const inquiryKinds = [
  { value: 'order', label: '주문·배송' },
  { value: 'refund', label: '취소·환불' },
  { value: 'payment', label: '결제' },
  { value: 'account', label: '회원 정보' },
  { value: 'seller', label: '판매자 입점·정산' },
  { value: 'other', label: '기타' },
] as const

export type InquiryKind = (typeof inquiryKinds)[number]['value']

export interface Inquiry {
  id: number
  kind: InquiryKind
  kind_label: string
  /** 주문번호 */
  order: string | null
  body: string
  /** 답변 전이면 빈 문자열 */
  answer: string
  answered_at: string | null
  created_at: string
  /** 문의한 회원의 아이디. 관리자에게만 있음 */
  member?: string | null
}

export interface InquiryListResponse {
  count: number
  results: Inquiry[]
}

export const supportApi = {
  /** 내가 남긴 문의 */
  async mine(page: number): Promise<InquiryListResponse> {
    return (await httpClient.get('/support/inquiries/', { params: { page } })).data
  },

  async ask(data: { kind: InquiryKind; body: string; order: string | null }): Promise<Inquiry> {
    return (await httpClient.post('/support/inquiries/', data)).data
  },

  /** 모든 회원의 문의 (관리자) */
  async all(page: number, answered: boolean): Promise<InquiryListResponse> {
    return (await httpClient.get('/support/inquiries/all/', { params: { page, answered } })).data
  },

  async answer(id: number, answer: string): Promise<Inquiry> {
    return (await httpClient.post(`/support/inquiries/${id}/answer/`, { answer })).data
  },
}

export default supportApi
