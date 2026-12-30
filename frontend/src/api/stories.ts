import type { Page } from '@/hooks/usePagedList'
import { httpClient } from './http'
import type { DetailBlockInfo, ProductSeller } from './products'

/** 농부스토리 목록에 나오는 이야기 */
export interface StorySummary {
  id: number
  title: string
  seller: ProductSeller
  /** 이야기의 첫 사진. 사진이 없으면 null */
  cover: string | null
  /** 첫 글의 앞부분 */
  excerpt: string
  can_edit: boolean
  can_delete: boolean
  created_at: string
}

export interface Story extends StorySummary {
  body: DetailBlockInfo[]
}

// 사진을 여러 장 올리면 기본 10초보다 오래 걸릴 수 있음
const upload = { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 180000 }

export const storiesApi = {
  async list(page: number, seller?: number): Promise<Page<StorySummary>> {
    return (await httpClient.get('/stories/', { params: { page, seller }, publicRequest: true })).data
  },

  /** 내가 쓴 이야기 */
  async mine(page: number): Promise<Page<StorySummary>> {
    return (await httpClient.get('/stories/', { params: { page, mine: true } })).data
  },

  async detail(id: number): Promise<Story> {
    return (await httpClient.get(`/stories/${id}/`, { publicRequest: true })).data
  },

  async create(data: FormData): Promise<Story> {
    return (await httpClient.post('/stories/', data, upload)).data
  },

  async update(id: number, data: FormData): Promise<Story> {
    return (await httpClient.patch(`/stories/${id}/`, data, upload)).data
  },

  async remove(id: number): Promise<void> {
    await httpClient.delete(`/stories/${id}/`)
  },
}

export default storiesApi
