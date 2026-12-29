import { httpClient } from './http'

export interface Amounts {
  count: number
  items_total: number
  shipping_total: number
  commission: number
  /** 수수료를 뺀, 판매자가 받는 금액 */
  amount: number
}

export interface PayoutAccount {
  bank: string
  holder: string
  /** 판매자에게는 끝 네 자리만, 관리자에게는 전체가 옴 */
  number: string
  updated_at: string
}

export interface Settlement extends Omit<Amounts, 'count'> {
  id: number
  username: string | null
  order_count: number
  bank: string
  holder: string
  number: string
  created_at: string
}

/** progress: 배송 끝나기 전, confirming: 구매 확정 전, held: 보류, ready: 정산할 수 있음 */
export type Stage = 'progress' | 'confirming' | 'held' | 'ready'

export interface MySettlements {
  commission_percent: number
  confirm_days: number
  stages: Record<Stage, Amounts>
  account: PayoutAccount | null
  paid: Settlement[]
}

export interface DueSeller {
  id: number
  username: string
  account: PayoutAccount | null
  ready: Amounts
  orders: { id: number; order_number: string; state: Exclude<Stage, 'progress'>; amount: number; payable_on: string; refund_open: boolean; refund_amount: number }[]
}

export interface DueSettlements {
  sellers: DueSeller[]
  paid: Settlement[]
}

export const settlementsApi = {
  async mine(): Promise<MySettlements> {
    return (await httpClient.get('/settlements/')).data
  },

  async saveAccount(data: { bank: string; holder: string; number: string }): Promise<PayoutAccount> {
    return (await httpClient.put('/settlements/account/', data)).data
  },

  /** 관리자만. 판매자별로 보낼 돈 */
  async due(): Promise<DueSettlements> {
    return (await httpClient.get('/settlements/due/')).data
  },

  /** 관리자만. 실제로 이체한 뒤 기록함. 돈을 보내지는 않음 */
  async record(seller: number, amount: number): Promise<Settlement> {
    return (await httpClient.post('/settlements/', { seller, amount })).data
  },

  async hold(order: number, held: boolean): Promise<void> {
    await httpClient.post('/settlements/hold/', { order, held })
  },
}

export default settlementsApi
