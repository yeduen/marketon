import { useCallback, useEffect, useState } from 'react'
import type { Inquiry, InquiryListResponse } from '@/api/support'

/** 문의 목록을 첫 페이지부터 이어 붙여 불러옴. load가 바뀌면 처음부터 다시 */
export const useInquiries = (load: (page: number) => Promise<InquiryListResponse>) => {
  const [items, setItems] = useState<Inquiry[]>([])
  const [total, setTotal] = useState(0)
  const [request, setRequest] = useState({ page: 1 })
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')

  useEffect(() => {
    let cancelled = false
    setStatus('loading')
    load(request.page)
      .then((data) => {
        if (cancelled) return
        // 보는 사이 목록이 밀려 같은 문의가 두 번 나오지 않게 함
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
    setItems,
    status,
    hasMore: status === 'ready' && request.page * 20 < total,
    reload: useCallback(() => setRequest({ page: 1 }), []),
    retry: useCallback(() => setRequest(prev => ({ ...prev })), []),
    more: useCallback(() => setRequest(({ page }) => ({ page: page + 1 })), []),
  }
}
