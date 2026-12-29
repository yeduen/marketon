import React, { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { notificationsApi } from '@/api/notifications'
import { useAuth } from '@/contexts/AuthContext'

const CHECK_EVERY = 60 * 1000

interface NotificationsContextType {
  /** 읽지 않은 알림 수. 로그인하지 않았으면 0 */
  unread: number
  /** 하나 또는 (id가 없으면) 모두 읽은 것으로 표시함 */
  read: (id?: number) => Promise<void>
}

const NotificationsContext = createContext<NotificationsContextType | undefined>(undefined)

/** 메뉴의 종 버튼과 알림 화면이 같은 숫자를 보도록 한 곳에서 관리함 */
export const NotificationsProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const userId = useAuth().state.user?.id
  const { pathname } = useLocation()
  const [unread, setUnread] = useState(0)
  // 읽음으로 표시하는 동안 확인한 숫자는 옛것일 수 있어 쓰지 않음
  const reads = useRef({ pending: 0, done: 0 })

  useEffect(() => setUnread(0), [userId])

  // 화면을 옮길 때, 탭으로 돌아왔을 때, 그리고 보고 있는 동안 1분마다 확인함
  useEffect(() => {
    if (userId === undefined) return
    let cancelled = false
    const check = () => {
      if (document.hidden || reads.current.pending) return
      const { done } = reads.current
      // 숫자는 참고용이라 실패하면 다음에 다시 확인함
      notificationsApi.unread().then((count) => { if (!cancelled && !reads.current.pending && reads.current.done === done) setUnread(count) }).catch(() => {})
    }
    check()
    const timer = setInterval(check, CHECK_EVERY)
    document.addEventListener('visibilitychange', check)
    return () => {
      cancelled = true
      clearInterval(timer)
      document.removeEventListener('visibilitychange', check)
    }
  }, [userId, pathname])

  const read = useCallback(async (id?: number) => {
    reads.current.pending += 1
    try {
      setUnread(await notificationsApi.read(id))
    } finally {
      reads.current.pending -= 1
      reads.current.done += 1
    }
  }, [])
  const value = useMemo(() => ({ unread, read }), [unread, read])

  return <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>
}

export const useNotifications = (): NotificationsContextType => {
  const context = useContext(NotificationsContext)
  if (!context) {
    throw new Error('useNotifications must be used within a NotificationsProvider')
  }
  return context
}
