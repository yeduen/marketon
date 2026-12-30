import React, { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { IonButton, IonPage, IonSpinner } from '@ionic/react'
import { eventsApi, type ShopEvent } from '@/api/events'
import DeleteButton from '@/components/DeleteButton'
import DetailBlocks from '@/components/DetailBlocks'
import PageContent from '@/components/PageContent'
import WebNavigation from '@/components/WebNavigation'
import { useAuth } from '@/contexts/AuthContext'
import { seasonStyle } from '@/utils/color'
import { describePeriod, eventLabels } from '@/utils/events'
import { isAdmin } from '@/utils/roles'
import '@/components/Post.css'
import './ProductListPage.css'

const EventView: React.FC<{ event: ShopEvent }> = ({ event }) => {
  const navigate = useNavigate()
  const { state } = useAuth()

  return (
    <article>
      <header className={`post__band${event.status === 'ended' ? ' post-card--over' : ''}`} style={seasonStyle(event.id)}>
        <div>
          <span className="post__label">{eventLabels[event.status]}</span>
          <h1>{event.title}</h1>
          <p>{describePeriod(event)}</p>
        </div>
      </header>
      <div className="post__body">
        {isAdmin(state.user) && (
          <div className="post__manage">
            <IonButton size="small" fill="outline" onClick={() => navigate(`/admin/events/${event.id}/edit`)}>고치기</IonButton>
            <DeleteButton
              name="이벤트"
              message="이 이벤트를 지울까요? 사진도 함께 지워지고, 되돌릴 수 없습니다."
              onDelete={async () => {
                await eventsApi.remove(event.id)
                navigate('/admin/events', { replace: true })
              }}
            />
          </div>
        )}
        <DetailBlocks blocks={event.body} />
        <p><Link to="/events">다른 이벤트 보기</Link></p>
      </div>
    </article>
  )
}

const EventPage: React.FC = () => {
  const { id } = useParams()
  const [event, setEvent] = useState<ShopEvent | null>(null)
  const [error, setError] = useState('')
  const [reloadCount, setReloadCount] = useState(0)

  useEffect(() => {
    let cancelled = false
    setEvent(null)
    setError('')
    eventsApi.detail(Number(id))
      .then((data) => { if (!cancelled) setEvent(data) })
      .catch((err: any) => {
        if (!cancelled) setError(err.response?.status === 404 ? '없는 이벤트입니다.' : '이벤트를 불러오지 못했습니다.')
      })
    return () => { cancelled = true }
  }, [id, reloadCount])

  return (
    <IonPage>
      <WebNavigation />
      <PageContent>
        {event ? <EventView key={event.id} event={event} /> : (
          <div className="product-list__status">
            {error ? (
              <>
                <p>{error}</p>
                <IonButton onClick={() => setReloadCount(prev => prev + 1)}>다시 시도</IonButton>
                <p><Link to="/events">이벤트 보기</Link></p>
              </>
            ) : <IonSpinner name="crescent" />}
          </div>
        )}
      </PageContent>
    </IonPage>
  )
}

export default EventPage
