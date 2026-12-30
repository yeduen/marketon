import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { IonButton, IonIcon, IonSpinner } from '@ionic/react'
import { arrowUndo, basket, car, card, chatbubble, checkmark, close, person, star } from 'ionicons/icons'
import { notificationsApi, type Notification } from '@/api/notifications'
import MyLayout from '@/components/MyLayout'
import { useNotifications } from '@/contexts/NotificationsContext'
import './my.css'

// 색은 주문 단계와 같은 것을 씀 (season.css의 .status--*)
const looks: Record<Notification['kind'], { icon: string; status: string }> = {
  received: { icon: basket, status: 'received' },
  shipped: { icon: car, status: 'shipped' },
  delivered: { icon: checkmark, status: 'delivered' },
  cancelled: { icon: close, status: 'cancelled' },
  refund: { icon: arrowUndo, status: 'refund' },
  settlement: { icon: card, status: 'preparing' },
  member: { icon: person, status: 'sold_out' },
  inquiry: { icon: chatbubble, status: 'delivered' },
  review: { icon: star, status: 'preparing' },
  question: { icon: chatbubble, status: 'received' },
}

const formatTime = (value: string) => new Date(value).toLocaleString('ko-KR', {
  month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit',
})

/** 나에게 온 알림. 누르면 그 주문이나 화면으로 감 */
const MyNotificationsPage: React.FC = () => {
  const { unread, read } = useNotifications()
  const [items, setItems] = useState<Notification[]>([])
  const [total, setTotal] = useState(0)
  const [request, setRequest] = useState({ page: 1 })
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [readFailed, setReadFailed] = useState(false)

  useEffect(() => {
    let cancelled = false
    setStatus('loading')
    notificationsApi.list(request.page)
      .then((data) => {
        if (cancelled) return
        // 보는 사이 새 알림이 와서 밀려난 것이 두 번 나오지 않게 함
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
  }, [request])

  const readAll = async () => {
    setReadFailed(false)
    try {
      await read()
      setItems(prev => prev.map(item => ({ ...item, is_read: true })))
    } catch {
      setReadFailed(true)
    }
  }

  return (
    <MyLayout>
      <div className="my-news__head">
        <h1>알림</h1>
        {unread > 0 && <IonButton fill="outline" size="small" onClick={readAll}>모두 읽음</IonButton>}
      </div>
      {readFailed && <p role="alert">읽음으로 표시하지 못했습니다. 잠시 후 다시 시도해주세요.</p>}
      <ul className="my-news">
        {items.map(({ id, kind, title, body, link, is_read, created_at }) => (
          <li key={id} className={`status--${looks[kind].status}`}>
            {/* 읽음 표시에 실패해도 화면은 열리게 함 */}
            <Link to={link} className={is_read ? undefined : 'my-news__new'} onClick={() => { if (!is_read) read(id).catch(() => {}) }}>
              <span className="my-news__icon" aria-hidden="true"><IonIcon icon={looks[kind].icon} /></span>
              <span className="my-news__text">
                <strong>{title}{!is_read && <em>새 알림</em>}</strong>
                <span>{body}</span>
                <time dateTime={created_at}>{formatTime(created_at)}</time>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {status === 'loading' && <IonSpinner name="crescent" />}
      {status === 'error' && (
        <>
          <p>알림을 불러오지 못했습니다.</p>
          <IonButton onClick={() => setRequest(prev => ({ ...prev }))}>다시 시도</IonButton>
        </>
      )}
      {status === 'ready' && items.length === 0 && (
        <p>아직 알림이 없습니다. 주문이 들어오거나 배송이 시작되면 여기에 알려드립니다.</p>
      )}
      {status === 'ready' && request.page * 20 < total && (
        <IonButton fill="outline" onClick={() => setRequest(({ page }) => ({ page: page + 1 }))}>더 보기</IonButton>
      )}
      {status === 'ready' && items.length > 0 && <p className="my-news__note">알림은 석 달 동안 보관합니다.</p>}
    </MyLayout>
  )
}

export default MyNotificationsPage
