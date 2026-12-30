import React from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { IonButton, IonIcon, IonPage } from '@ionic/react'
import { add } from 'ionicons/icons'
import { eventsApi } from '@/api/events'
import DeleteButton from '@/components/DeleteButton'
import PageContent from '@/components/PageContent'
import PagedList from '@/components/PagedList'
import WebNavigation from '@/components/WebNavigation'
import { usePagedList } from '@/hooks/usePagedList'
import { seasonStyle } from '@/utils/color'
import { describePeriod, eventLabels } from '@/utils/events'
import '@/components/Post.css'
import './settlement.css'

/** 관리자가 이벤트를 올리고 고치는 화면. 시작 전인 이벤트도 보임 */
const AdminEventsPage: React.FC = () => {
  const navigate = useNavigate()
  const list = usePagedList(eventsApi.list)

  return (
    <IonPage>
      <WebNavigation />
      <PageContent>
        <div className="settlement settlement--admin">
          <header>
            <h1>이벤트 관리</h1>
            <Link to="/admin">관리자 페이지로</Link>
          </header>
          <p className="settlement__hint">시작하는 날이 되면 <Link to="/events">이벤트</Link>에 저절로 나오고, 끝나는 날이 지나면 ‘끝난 이벤트’로 바뀝니다. 상품 가격은 바뀌지 않습니다.</p>
          <IonButton onClick={() => navigate('/admin/events/new')}>
            <IonIcon icon={add} slot="start" /> 이벤트 올리기
          </IonButton>
          <PagedList
            list={list}
            emptyText="아직 올린 이벤트가 없습니다."
            wrap={items => <ul className="post-rows">{items}</ul>}
            render={event => (
              <li key={event.id} style={seasonStyle(event.id)}>
                {event.cover
                  ? <img className="post-rows__cover" src={event.cover} alt="" />
                  : <span className="post-rows__cover" aria-hidden="true" />}
                <div>
                  <Link to={`/events/${event.id}`}>{event.title}</Link>
                  <small>{eventLabels[event.status]}, {describePeriod(event)}</small>
                </div>
                <span className="post__manage">
                  <IonButton size="small" fill="outline" onClick={() => navigate(`/admin/events/${event.id}/edit`)}>고치기</IonButton>
                  <DeleteButton
                    name="이벤트"
                    message={`‘${event.title}’ 이벤트를 지울까요? 사진도 함께 지워지고, 되돌릴 수 없습니다.`}
                    onDelete={async () => {
                      await eventsApi.remove(event.id)
                      list.reload()
                    }}
                  />
                </span>
              </li>
            )}
          />
        </div>
      </PageContent>
    </IonPage>
  )
}

export default AdminEventsPage
