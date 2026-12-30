import type { Page } from '@/hooks/usePagedList'
import { httpClient } from './http'
import type { Product } from './products'

export const wishesApi = {
  /** 찜한 상품. 최근에 찜한 것부터 */
  async list(page: number): Promise<Page<Product>> {
    return (await httpClient.get('/wishes/', { params: { page } })).data
  },

  /** 찜한 상품의 번호 */
  async ids(): Promise<number[]> {
    return (await httpClient.get('/wishes/ids/')).data
  },

  async add(product: number): Promise<void> {
    await httpClient.put(`/wishes/${product}/`)
  },

  async remove(product: number): Promise<void> {
    await httpClient.delete(`/wishes/${product}/`)
  },
}

export default wishesApi
