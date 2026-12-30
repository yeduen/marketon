import { useCallback, useEffect, useState } from 'react'

export interface Page<T> {
  count: number
  results: T[]
}

/** 20개씩 나오는 목록을 첫 페이지부터 이어 붙여 불러옴. load가 바뀌면 처음부터 다시 */
export const usePagedList = <T extends { id: number }>(load: (page: number) => Promise<Page<T>>) => {
  const [items, setItems] = useState<T[]>([])
  const [total, setTotal] = useState(0)
  const [request, setRequest] = useState({ page: 1 })
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')

  useEffect(() => {
    let cancelled = false
    setStatus('loading')
    load(request.page)
      .then((data) => {
        if (cancelled) return
        // 보는 사이 목록이 밀려 같은 것이 두 번 나오지 않게 함
        setItems(prev => (request.page === 1
          ? data.results
          : [...prev, ...data.results.filter(item => !prev.some(({ id }) => id === item.id))]))
        setTotal(data.count)
        setStatus('ready')
      })
      .catch(() => {
        if (!cancelled) setStatus('error')
      })
    return () => { cancelled = true }
  }, [load, request])

  return {
    items,
    status,
    hasMore: status === 'ready' && request.page * 20 < total,
    replace: useCallback((changed: T) => setItems(prev => prev.map(item => (item.id === changed.id ? changed : item))), []),
    reload: useCallback(() => setRequest({ page: 1 }), []),
    retry: useCallback(() => setRequest(prev => ({ ...prev })), []),
    more: useCallback(() => setRequest(({ page }) => ({ page: page + 1 })), []),
  }
}
