import React, { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { cartsApi, type Cart } from '@/api/carts'
import { useAuth } from '@/contexts/AuthContext'

interface CartContextType {
  /** 로그인하지 않았거나 아직 불러오지 못했으면 null */
  cart: Cart | null
  failed: boolean
  reload: () => Promise<void>
  add: (productId: number, quantity: number) => Promise<void>
  update: (itemId: number, quantity: number) => Promise<void>
  remove: (itemId: number) => Promise<void>
}

const CartContext = createContext<CartContextType | undefined>(undefined)

/** 메뉴의 숫자, 상품 화면, 장바구니 화면이 같은 장바구니를 보도록 한 곳에서 관리함 */
export const CartProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { state } = useAuth()
  const userId = state.user?.id
  const [cart, setCart] = useState<Cart | null>(null)
  const [failed, setFailed] = useState(false)

  const reload = useCallback(async () => {
    setFailed(false)
    try {
      setCart(await cartsApi.get())
    } catch {
      setFailed(true)
    }
  }, [])

  // 다른 사람으로 로그인하면 그 사람의 장바구니로 바꿈
  useEffect(() => {
    let cancelled = false
    setCart(null)
    setFailed(false)
    if (userId === undefined) return
    cartsApi.get()
      .then((data) => { if (!cancelled) setCart(data) })
      .catch(() => { if (!cancelled) setFailed(true) })
    return () => { cancelled = true }
  }, [userId])

  const value = useMemo<CartContextType>(() => ({
    cart,
    failed,
    reload,
    add: async (productId, quantity) => setCart(await cartsApi.add(productId, quantity)),
    update: async (itemId, quantity) => setCart(await cartsApi.update(itemId, quantity)),
    remove: async (itemId) => setCart(await cartsApi.remove(itemId)),
  }), [cart, failed, reload])

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export const useCart = (): CartContextType => {
  const context = useContext(CartContext)
  if (!context) {
    throw new Error('useCart must be used within a CartProvider')
  }
  return context
}
