import React, { useCallback, useState } from 'react'
import { IonButton } from '@ionic/react'
import { questionsApi, type Question } from '@/api/questions'
import PagedList from '@/components/PagedList'
import QuestionCard from '@/components/QuestionCard'
import ReplyForm from '@/components/ReplyForm'
import SellerLayout from '@/components/SellerLayout'
import { useAuth } from '@/contexts/AuthContext'
import { usePagedList } from '@/hooks/usePagedList'
import { isAdmin } from '@/utils/roles'

const ReceivedQuestion: React.FC<{ question: Question; onAnswered: (question: Question) => void; onDeleted: () => void }> = ({ question, onAnswered, onDeleted }) => {
  const [writing, setWriting] = useState(false)

  return (
    <QuestionCard
      question={question}
      showProduct
      onDeleted={onDeleted}
      buttons={question.can_answer && !writing && (
        <IonButton size="small" fill={question.answered_at ? 'clear' : 'solid'} onClick={() => setWriting(true)}>
          {question.answered_at ? '답변 고치기' : '답변 쓰기'}
        </IonButton>
      )}
    >
      {writing && (
        <ReplyForm
          label="답변"
          text={question.answer}
          maxLength={1000}
          submitLabel="답변 보내기"
          onCancel={() => setWriting(false)}
          onSubmit={async (text) => {
            onAnswered(await questionsApi.answer(question.id, text))
            setWriting(false)
          }}
        />
      )}
    </QuestionCard>
  )
}

const Questions: React.FC<{ waiting: boolean }> = ({ waiting }) => {
  const list = usePagedList(useCallback((page: number) => questionsApi.received(page, waiting), [waiting]))

  return (
    <PagedList
      list={list}
      emptyText={waiting ? '답변을 기다리는 문의가 없습니다.' : '아직 들어온 문의가 없습니다.'}
      render={question => <ReceivedQuestion key={question.id} question={question} onAnswered={list.replace} onDeleted={list.reload} />}
    />
  )
}

/** 내 상품에 달린 문의에 답하는 화면. 관리자에게는 모든 문의가 보임 */
const SellerQuestionsPage: React.FC = () => {
  const { state } = useAuth()
  const [waiting, setWaiting] = useState(true)

  return (
    <SellerLayout>
      <h1>{isAdmin(state.user) ? '전체 상품 문의' : '상품 문의'}</h1>
      <p>답변은 상품 화면에 문의와 함께 나옵니다. 비밀글의 답변은 물어본 사람과 관리자만 볼 수 있습니다.</p>
      <div className="seller__filters" role="group" aria-label="문의 고르기">
        <button type="button" className="status--preparing" aria-pressed={waiting} onClick={() => setWaiting(true)}>답변 기다림</button>
        <button type="button" aria-pressed={!waiting} onClick={() => setWaiting(false)}>전체</button>
      </div>
      <Questions key={String(waiting)} waiting={waiting} />
    </SellerLayout>
  )
}

export default SellerQuestionsPage
