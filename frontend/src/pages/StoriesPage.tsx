import React, { useCallback } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { IonPage } from '@ionic/react'
import { storiesApi } from '@/api/stories'
import PageContent from '@/components/PageContent'
import PagedList from '@/components/PagedList'
import StoryCard from '@/components/StoryCard'
import WebNavigation from '@/components/WebNavigation'
import { usePagedList } from '@/hooks/usePagedList'
import './ProductListPage.css'

/** 농부스토리. ?seller=가 있으면 한 판매자의 이야기만 */
const StoriesPage: React.FC = () => {
  const [searchParams] = useSearchParams()
  const seller = Number(searchParams.get('seller')) || undefined
  const list = usePagedList(useCallback((page: number) => storiesApi.list(page, seller), [seller]))
  const name = seller && list.items[0]?.seller.name

  return (
    <IonPage>
      <WebNavigation />
      <PageContent>
        <header className="page-banner">
          <div>
            <h1>농부스토리</h1>
            <p>{name ? `${name}의 이야기` : '무엇을 어떻게 키우는지, 키운 사람이 직접 들려드립니다.'}</p>
          </div>
        </header>
        <div className="product-list">
          {seller && <p><Link to="/farmers">모든 농부의 이야기 보기</Link></p>}
          <PagedList
            list={list}
            emptyText="아직 올라온 이야기가 없습니다."
            wrap={items => <ul className="stories stories--lead">{items}</ul>}
            render={story => <li key={story.id}><StoryCard story={story} /></li>}
          />
        </div>
      </PageContent>
    </IonPage>
  )
}

export default StoriesPage
