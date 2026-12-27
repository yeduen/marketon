import type { User } from '@/contexts/AuthContext'

// 화면에서 버튼을 보여줄지 정하는 용도. 실제 권한은 서버가 요청마다 다시 확인함
export const isAdmin = (user: User | null): boolean => !!user?.is_staff
export const canSell = (user: User | null): boolean => !!(user?.is_staff || user?.is_seller)
