import React, { useCallback, useState } from 'react'
import { IonButton } from '@ionic/react'
import type { Product } from '@/api/products'
import { questionsApi } from '@/api/questions'
import PagedList from '@/components/PagedList'
import QuestionCard from '@/components/QuestionCard'
import QuestionForm from '@/components/QuestionForm'
import { useAuth } from '@/contexts/AuthContext'
import { useLoginModal } from '@/contexts/LoginModalContext'
import { usePagedList } from '@/hooks/usePagedList'

/** 상품 화면 아래의 문의 */
const ProductQuestions: React.FC<{ product: Product }> = ({ product }) => {
  const { state } = useAuth()
  const { openLogin } = useLoginModal()
  const [asking, setAsking] = useState(false)
  const [asked, setAsked] = useState(false)
  // 로그인하거나 로그아웃하면 읽을 수 있는 비밀글이 달라지므로 다시 불러옴
  const viewer = state.user?.username
  const list = usePagedList(useCallback((page: number) => questionsApi.ofProduct(product.id, page), [product.id, viewer]))
  const mine = !!viewer && product.created_by === viewer

  return (
    <section className="questions">
      <header>
        <h2>상품 문의</h2>
        {product.is_active && !mine && !asking && (
          <IonButton onClick={() => { setAsked(false); if (state.isAuthenticated) setAsking(true); else openLogin() }}>
            판매자에게 묻기
          </IonButton>
        )}
      </header>
      {asked && <p role="status" className="inquiry-done">문의를 보냈습니다. 판매자가 답하면 알림으로 알려드립니다.</p>}
      {asking && (
        <QuestionForm
          product={product.id}
          onCancel={() => setAsking(false)}
          onAsked={() => {
            setAsking(false)
            setAsked(true)
            list.reload()
          }}
        />
      )}
      <PagedList
        list={list}
        emptyText="아직 문의가 없습니다."
        render={question => <QuestionCard key={question.id} question={question} onDeleted={list.reload} />}
      />
    </section>
  )
}

export default ProductQuestions
