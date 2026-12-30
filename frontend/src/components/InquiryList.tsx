import React from 'react'
import { IonButton, IonSpinner } from '@ionic/react'
import type { Inquiry } from '@/api/support'
import type { useInquiries } from '@/hooks/useInquiries'

interface InquiryListProps {
  list: ReturnType<typeof useInquiries>
  emptyText: string
  render: (inquiry: Inquiry) => React.ReactNode
}

const InquiryList: React.FC<InquiryListProps> = ({ list, emptyText, render }) => (
  <>
    {list.items.map(render)}
    {list.status === 'loading' && <IonSpinner name="crescent" />}
    {list.status === 'error' && (
      <>
        <p>문의를 불러오지 못했습니다.</p>
        <IonButton onClick={list.retry}>다시 시도</IonButton>
      </>
    )}
    {list.status === 'ready' && list.items.length === 0 && <p>{emptyText}</p>}
    {list.hasMore && <IonButton fill="outline" onClick={list.more}>더 보기</IonButton>}
  </>
)

export default InquiryList
