import type { Page } from '@/hooks/usePagedList'
import { httpClient } from './http'
import type { DetailBlockInfo } from './products'

/** 목록에 나오는 이벤트. 날짜는 '2027-01-10' 모양 */
export interface EventSummary {
  id: number
  title: string
  starts_on: string
  /** 정하지 않았으면 null */
  ends_on: string | null
  /** 시작 전인 이벤트는 관리자에게만 내려옴 */
  status: 'upcoming' | 'ongoing' | 'ended'
  cover: string | null
  excerpt: string
}

export interface ShopEvent extends EventSummary {
  body: DetailBlockInfo[]
}

// 사진을 여러 장 올리면 기본 10초보다 오래 걸릴 수 있음
const upload = { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 180000 }

export const eventsApi = {
  async list(page: number): Promise<Page<EventSummary>> {
    return (await httpClient.get('/events/', { params: { page }, publicRequest: true })).data
  },

  async detail(id: number): Promise<ShopEvent> {
    return (await httpClient.get(`/events/${id}/`, { publicRequest: true })).data
  },

  async create(data: FormData): Promise<ShopEvent> {
    return (await httpClient.post('/events/', data, upload)).data
  },

  async update(id: number, data: FormData): Promise<ShopEvent> {
    return (await httpClient.patch(`/events/${id}/`, data, upload)).data
  },

  async remove(id: number): Promise<void> {
    await httpClient.delete(`/events/${id}/`)
  },
}

export default eventsApi
