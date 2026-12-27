import { httpClient } from './http'

export interface Member {
  id: number
  username: string
  email: string
  is_staff: boolean
  is_seller: boolean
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

  setSeller: async (id: number, isSeller: boolean): Promise<Member> =>
    (await httpClient.patch(`/auth/users/${id}/`, { is_seller: isSeller })).data,
}
