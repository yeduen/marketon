import { httpClient } from './http'

export interface Member {
  id: number
  username: string
  email: string
  phone_number: string | null
  address: string
  is_staff: boolean
  is_seller: boolean
  seller_requested: boolean
  date_joined: string
}

export interface MemberListResponse {
  count: number
  results: Member[]
}

/** 관리자만 쓸 수 있는 회원 API */
export const membersApi = {
  list: async (params: { search?: string; page?: number }): Promise<MemberListResponse> =>
    (await httpClient.get('/auth/users/', { params })).data,

  /** 판매자 지정·해제, 판매자 신청 거절(seller_requested: false) */
  update: async (id: number, data: { is_seller?: boolean; seller_requested?: false }): Promise<Member> =>
    (await httpClient.patch(`/auth/users/${id}/`, data)).data,
}
