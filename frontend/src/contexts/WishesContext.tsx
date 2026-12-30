import React, { createContext, ReactNode, useContext, useEffect, useMemo, useState } from 'react'
import { IonToast } from '@ionic/react'
import { wishesApi } from '@/api/wishes'
import { useAuth } from '@/contexts/AuthContext'
import { getErrorMessage } from '@/utils/errors'

interface WishesContextType {
  /** 찜한 상품의 번호. 로그인하지 않았거나 아직 불러오지 못했으면 null */
  wished: ReadonlySet<number> | null
  /** 찜하거나 뺌. 하트를 먼저 바꾸고, 실패하면 되돌리고 알려줌 */
  setWished: (product: number, wish: boolean) => Promise<void>
}

const WishesContext = createContext<WishesContextType | undefined>(undefined)

/** 상품 카드와 상품 화면의 하트가 같은 목록을 보도록 한 곳에서 관리함 */
export const WishesProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { state } = useAuth()
  const userId = state.user?.id
  const [wished, setIds] = useState<ReadonlySet<number> | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    setIds(null)
    if (userId === undefined) return
    // 불러오지 못하면 하트가 비어 보일 뿐이고, 눌러서 찜하는 것은 그대로 됨
    wishesApi.ids().then((ids) => { if (!cancelled) setIds(new Set(ids)) }).catch(() => {})
    return () => { cancelled = true }
  }, [userId])

  const value = useMemo<WishesContextType>(() => {
    const mark = (product: number, wish: boolean) => setIds((prev) => {
      const next = new Set(prev)
      if (wish) next.add(product)
      else next.delete(product)
      return next
    })
    return {
      wished,
      setWished: async (product, wish) => {
        mark(product, wish)
        try {
          await (wish ? wishesApi.add(product) : wishesApi.remove(product))
        } catch (err) {
          mark(product, !wish)
          setError(getErrorMessage(err))
        }
      },
    }
  }, [wished])

  return (
    <WishesContext.Provider value={value}>
      {children}
      <IonToast isOpen={!!error} message={error} duration={4000} color="danger" onDidDismiss={() => setError('')} />
    </WishesContext.Provider>
  )
}

export const useWishes = (): WishesContextType => {
  const context = useContext(WishesContext)
  if (!context) {
    throw new Error('useWishes must be used within a WishesProvider')
  }
  return context
}
