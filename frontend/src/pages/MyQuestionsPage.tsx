import React from 'react'
import { Link } from 'react-router-dom'
import { questionsApi } from '@/api/questions'
import MyLayout from '@/components/MyLayout'
import PagedList from '@/components/PagedList'
import QuestionCard from '@/components/QuestionCard'
import { usePagedList } from '@/hooks/usePagedList'

/** 내가 판매자에게 남긴 상품 문의 */
const MyQuestionsPage: React.FC = () => {
  const list = usePagedList(questionsApi.mine)

  return (
    <MyLayout>
      <h1>상품 문의</h1>
      <p>상품 화면에서 판매자에게 물은 내용입니다. 주문, 결제, 환불이 궁금하면 <Link to="/my/inquiries">1:1 문의</Link>를 남겨주세요.</p>
      <PagedList
        list={list}
        emptyText="아직 남긴 상품 문의가 없습니다."
        render={question => <QuestionCard key={question.id} question={question} showProduct onDeleted={list.reload} />}
      />
    </MyLayout>
  )
}

export default MyQuestionsPage
