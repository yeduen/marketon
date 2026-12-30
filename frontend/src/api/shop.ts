import { httpClient } from './http'

/** 판매자가 고치는 자기 상점 정보 */
export interface Shop {
  id: number
  /** 아직 정하지 않았으면 null */
  shop_name: string | null
  shop_region: string
  shop_intro: string
  shop_photo: string | null
}

/** 누구나 보는 판매자 소개 */
export interface Seller {
  id: number
  name: string
  region: string
  intro: string
  photo: string | null
}

export const shopApi = {
  async get(): Promise<Shop> {
    return (await httpClient.get('/auth/shop/')).data
  },

  /** 사진을 보내지 않으면 지금 사진이 남고, 빈 값을 보내면 지워짐 */
  async update(data: FormData): Promise<Shop> {
    return (await httpClient.patch('/auth/shop/', data, {
      headers: { 'Content-Type': 'multipart/form-data' }, timeout: 60000 })).data
  },

  async seller(id: number): Promise<Seller> {
    return (await httpClient.get(`/auth/sellers/${id}/`, { publicRequest: true })).data
  },
}

export default shopApi
