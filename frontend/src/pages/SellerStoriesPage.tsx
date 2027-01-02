import React from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { IonButton, IonIcon } from '@ionic/react'
import { add } from 'ionicons/icons'
import { storiesApi } from '@/api/stories'
import DeleteButton from '@/components/DeleteButton'
import PagedList from '@/components/PagedList'
import SellerLayout from '@/components/SellerLayout'
import { usePagedList } from '@/hooks/usePagedList'
import { seasonStyle } from '@/utils/color'
import { formatDate } from '@/utils/format'
import '@/components/Post.css'
import './ProductManagePage.css'

/** 내가 쓴 농부스토리 */
const SellerStoriesPage: React.FC = () => {
  const navigate = useNavigate()
  const list = usePagedList(storiesApi.mine)

  return (
    <SellerLayout>
      <div className="product-manage__title">
        <h1>농부스토리</h1>
        <IonButton onClick={() => navigate('/seller/stories/new')}>
          <IonIcon icon={add} slot="start" /> 이야기 쓰기
        </IonButton>
      </div>
      <p>농장과 사람의 이야기를 들려주세요. <Link to="/farmers">농부스토리</Link>와 내 판매자 화면에 나오고, 이야기 아래에 내 상품이 함께 보입니다.</p>
      <PagedList
        list={list}
        emptyText="아직 쓴 이야기가 없습니다."
        wrap={items => <ul className="post-rows">{items}</ul>}
        render={story => (
          <li key={story.id} style={seasonStyle(story.id)}>
            {story.cover
              ? <img className="post-rows__cover" src={story.cover} alt="" />
              : <span className="post-rows__cover post-rows__cover--empty" aria-hidden="true"><span className="season-circle">🌾</span></span>}
            <div>
              <Link to={`/farmers/${story.id}`}>{story.title}</Link>
              <small>{formatDate(story.created_at)}</small>
            </div>
            <span className="post__manage">
              <IonButton size="small" fill="outline" onClick={() => navigate(`/seller/stories/${story.id}/edit`)}>고치기</IonButton>
              <DeleteButton
                name="이야기"
                message={`‘${story.title}’ 이야기를 지울까요? 사진도 함께 지워지고, 되돌릴 수 없습니다.`}
                onDelete={async () => {
                  await storiesApi.remove(story.id)
                  list.reload()
                }}
              />
            </span>
          </li>
        )}
      />
    </SellerLayout>
  )
}

export default SellerStoriesPage
