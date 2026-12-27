import { httpClient } from './http'

export interface Category {
  id: number
  name: string
  description: string
  emoji: string
  color: string
  order: number
  /** 숨긴 상품까지 센 개수. 관리자에게만 내려옴 */
  products_count: number | null
}

export type CategoryInput = Pick<Category, 'name' | 'description' | 'emoji' | 'color'> & { order?: number }

export const categoriesApi = {
  list: async (): Promise<Category[]> =>
    (await httpClient.get('/categories/', { publicRequest: true })).data,

  create: async (data: CategoryInput): Promise<Category> =>
    (await httpClient.post('/categories/', data)).data,

  update: async (id: number, data: CategoryInput): Promise<Category> =>
    (await httpClient.patch(`/categories/${id}/`, data)).data,

  remove: async (id: number): Promise<void> => {
    await httpClient.delete(`/categories/${id}/`)
  },
}
