import { httpClient } from './http'

export interface Notification {
  id: number
  kind: 'received' | 'shipped' | 'delivered' | 'cancelled' | 'refund' | 'settlement' | 'member' | 'inquiry' | 'review' | 'question'
  title: string
  body: string
  /** 누르면 열리는 화면의 주소 */
  link: string
  is_read: boolean
  created_at: string
}

export interface NotificationListResponse {
  count: number
  results: Notification[]
}

export const notificationsApi = {
  async list(page: number): Promise<NotificationListResponse> {
    return (await httpClient.get('/notifications/', { params: { page } })).data
  },

  /** 읽지 않은 알림 수. 보고 있는 화면을 방해하지 않도록 로그인이 끝났어도 로그인 화면으로 보내지 않음 */
  async unread(): Promise<number> {
    return (await httpClient.get('/notifications/unread/', { skipLoginRedirect: true })).data.unread
  },

  /** id가 없으면 모두 읽음. 남은 수를 돌려줌 */
  async read(id?: number): Promise<number> {
    return (await httpClient.post('/notifications/read/', { id })).data.unread
  },
}
