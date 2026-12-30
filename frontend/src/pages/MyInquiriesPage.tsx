import React from 'react'
import { Link } from 'react-router-dom'
import { supportApi } from '@/api/support'
import InquiryCard from '@/components/InquiryCard'
import InquiryForm from '@/components/InquiryForm'
import MyLayout from '@/components/MyLayout'
import PagedList from '@/components/PagedList'
import { usePagedList } from '@/hooks/usePagedList'

/** 문의를 남기고 답변을 보는 화면 */
const MyInquiriesPage: React.FC = () => {
  const list = usePagedList(supportApi.mine)

  return (
    <MyLayout>
      <h1>1:1 문의</h1>
      <p>먼저 <Link to="/support">자주 묻는 질문</Link>을 보시면 바로 해결될 수도 있습니다. 상품이 궁금하면 상품 화면에서 판매자에게 물어보세요. 문의와 답변은 나와 마켓온만 볼 수 있습니다.</p>
      <InquiryForm onAsked={list.reload} />
      <h2>내가 남긴 문의</h2>
      <PagedList
        list={list}
        emptyText="아직 남긴 문의가 없습니다."
        render={inquiry => <InquiryCard key={inquiry.id} inquiry={inquiry} orderPath="/my/orders" />}
      />
    </MyLayout>
  )
}

export default MyInquiriesPage
