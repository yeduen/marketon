import React from 'react'
import { IonPage } from '@ionic/react'
import { eventsApi } from '@/api/events'
import PageContent from '@/components/PageContent'
import PagedList from '@/components/PagedList'
import PostCard from '@/components/PostCard'
import WebNavigation from '@/components/WebNavigation'
import { usePagedList } from '@/hooks/usePagedList'
import { describePeriod, eventLabels } from '@/utils/events'
import './ProductListPage.css'

/** 이벤트 목록. 진행 중인 것이 먼저, 끝난 것은 뒤에 나옴 */
const EventsPage: React.FC = () => {
  const list = usePagedList(eventsApi.list)

  return (
    <IonPage>
      <WebNavigation />
      <PageContent>
        <header className="page-banner">
          <div>
            <h1>이벤트</h1>
            <p>마켓온의 할인과 행사 소식입니다.</p>
          </div>
        </header>
        <div className="product-list">
          <PagedList
            list={list}
            emptyText="지금은 진행 중인 이벤트가 없습니다."
            wrap={items => <ul className="posts posts--lead">{items}</ul>}
            render={event => (
              <li key={event.id}>
                <PostCard
                  id={event.id}
                  to={`/events/${event.id}`}
                  title={event.title}
                  cover={event.cover}
                  emoji="🎁"
                  excerpt={event.excerpt}
                  footer={describePeriod(event)}
                  label={eventLabels[event.status]}
                  over={event.status === 'ended'}
                />
              </li>
            )}
          />
        </div>
      </PageContent>
    </IonPage>
  )
}

export default EventsPage
