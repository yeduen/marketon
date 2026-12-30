import type { ReactNode } from 'react'
import { IonButton, IonSpinner } from '@ionic/react'
import type { usePagedList } from '@/hooks/usePagedList'

interface PagedListProps<T extends { id: number }> {
  list: ReturnType<typeof usePagedList<T>>
  emptyText: string
  render: (item: T) => ReactNode
}

const PagedList = <T extends { id: number }>({ list, emptyText, render }: PagedListProps<T>) => (
  <>
    {list.items.map(render)}
    {list.status === 'loading' && <IonSpinner name="crescent" />}
    {list.status === 'error' && (
      <>
        <p>목록을 불러오지 못했습니다.</p>
        <IonButton onClick={list.retry}>다시 시도</IonButton>
      </>
    )}
    {list.status === 'ready' && list.items.length === 0 && <p>{emptyText}</p>}
    {list.hasMore && <IonButton fill="outline" onClick={list.more}>더 보기</IonButton>}
  </>
)

export default PagedList
