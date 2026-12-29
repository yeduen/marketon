import React, { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { categoriesApi, type Category } from '@/api/categories'

interface CategoriesContextType {
  categories: Category[]
  status: 'loading' | 'ready' | 'error'
  reload: () => Promise<void>
}

const CategoriesContext = createContext<CategoriesContextType | undefined>(undefined)

/** 메뉴, 홈, 상품 목록, 관리자 화면이 같은 카테고리 목록을 쓰도록 한 곳에서 불러옴 */
export const CategoriesProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [categories, setCategories] = useState<Category[]>([])
  const [status, setStatus] = useState<CategoriesContextType['status']>('loading')

  const reload = useCallback(async () => {
    try {
      setCategories(await categoriesApi.list())
      setStatus('ready')
    } catch {
      setStatus('error')
    }
  }, [])

  useEffect(() => {
    reload()
  }, [reload])

  const value = useMemo(() => ({ categories, status, reload }), [categories, status, reload])
  return <CategoriesContext.Provider value={value}>{children}</CategoriesContext.Provider>
}

/** 상품은 카테고리를 이름으로만 알고 있으므로, 이름으로 색과 그림을 찾음. 없어진 카테고리는 초록 새싹 */
export const useCategoryLook = (name?: string) => {
  const category = useCategories().categories.find(item => item.name === name)
  return { color: category?.color || '#27804A', emoji: category?.emoji || '🌱' }
}

export const useCategories = (): CategoriesContextType => {
  const context = useContext(CategoriesContext)
  if (!context) {
    throw new Error('useCategories must be used within a CategoriesProvider')
  }
  return context
}
