import React, { type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { IonButton, IonPage } from '@ionic/react'
import PageContent from '@/components/PageContent'
import WebNavigation from '@/components/WebNavigation'
import { company } from '@/legal/company'
import './SupportPage.css'

// 기능이 바뀌면 답도 함께 고쳐야 함
const groups: { title: string; status: string; questions: [string, ReactNode][] }[] = [
  {
    title: '주문과 결제',
    status: 'received',
    questions: [
      ['사기 전에 상품에 대해 물어보고 싶어요.', '상품 화면 아래의 ‘판매자에게 묻기’에서 판매자에게 직접 물어보세요. 답변하면 알림이 갑니다. 다른 사람이 보지 못하게 비밀글로 물을 수도 있습니다.'],
      ['어떤 방법으로 결제할 수 있나요?', '카드와 간편결제로 결제할 수 있습니다. 토스페이먼츠 결제창에서 진행하며, 마켓온은 카드번호를 저장하지 않습니다.'],
      ['한 번에 결제했는데 주문이 여러 개로 나뉘었어요.', '판매자마다 따로 보내기 때문에 주문도 판매자별로 나뉩니다. 결제는 한 번만 됩니다.'],
      ['주문을 취소하고 싶어요.', <>판매자가 상품을 준비하기 전이면 <Link to="/my/orders">주문 내역</Link>에서 바로 취소할 수 있고, 결제한 금액을 모두 돌려받습니다. 취소 버튼이 보이지 않으면 1:1 문의로 알려주세요.</>],
    ],
  },
  {
    title: '배송',
    status: 'shipped',
    questions: [
      ['배송비는 얼마인가요?', '판매자마다 다르며 상품 화면과 장바구니에 나옵니다. 같은 판매자의 상품을 함께 주문하면 배송비는 한 번만 냅니다.'],
      ['내 상품이 어디쯤 왔는지 알고 싶어요.', <>판매자가 상품을 보내면 알림이 가고, <Link to="/my/orders">주문 내역</Link>에 택배사와 송장번호가 나옵니다.</>],
      ['주문한 뒤에 배송지를 바꿀 수 있나요?', '주문한 뒤에는 바꿀 수 없습니다. 상품을 준비하기 전이면 주문을 취소하고 새 주소로 다시 주문해주세요.'],
    ],
  },
  {
    title: '환불',
    status: 'refund',
    questions: [
      ['상품이 상했거나 잘못 왔어요.', <><Link to="/my/orders">주문 내역</Link>의 ‘환불 신청’에서 상품 상태가 보이는 사진과 함께 신청해주세요. 신선식품은 받은 뒤 48시간 안에 신청하시면 확인이 빠릅니다.</>],
      ['환불 신청 버튼이 보이지 않아요.', '판매자가 상품을 보낸 뒤부터 대금을 정산받기 전까지, 주문마다 한 번 신청할 수 있습니다. 그 뒤에도 문제가 있으면 1:1 문의로 주문을 골라 알려주세요.'],
      ['마음이 바뀌었는데 환불받을 수 있나요?', <>1:1 문의로 알려주세요. 할 수 있는 기간과 환불이 안 되는 경우는 <Link to="/terms">이용약관</Link>의 ‘취소와 환불’에 있습니다.</>],
      ['환불한 돈은 언제 들어오나요?', '결제한 방법으로 돌려드립니다. 카드사에 따라 며칠 더 걸릴 수 있습니다.'],
    ],
  },
  {
    title: '후기와 회원 정보',
    status: 'delivered',
    questions: [
      ['비밀번호를 잊어버렸어요.', <><Link to="/password/forgot">비밀번호 찾기</Link>에 가입한 이메일을 적으시면 새로 정할 수 있는 링크를 보내드립니다. 구글이나 카카오로 가입하셨다면 그 버튼으로 로그인해주세요.</>],
      ['상품 후기는 누가 쓸 수 있나요?', <>상품을 배송받은 구매자가 산 상품마다 한 번 쓸 수 있습니다. 마이페이지의 <Link to="/my/reviews">내 후기</Link>에서 쓰고 고칠 수 있습니다.</>],
      ['주소를 바꾸고 싶어요.', <>마이페이지의 <Link to="/my/profile">내 정보</Link>에서 바꿀 수 있습니다. 이미 한 주문의 배송지는 바뀌지 않습니다.</>],
      ['탈퇴하고 싶어요.', <><Link to="/my/withdraw">회원 탈퇴</Link>에서 할 수 있습니다. 배송, 환불, 정산이 끝나지 않은 거래가 있으면 끝난 뒤에 할 수 있습니다.</>],
    ],
  },
  {
    title: '판매자',
    status: 'sold_out',
    questions: [
      ['마켓온에서 팔고 싶어요.', <><Link to="/register">회원가입</Link>에서 ‘판매자’를 골라 신청해주세요. 관리자가 승인하면 알림이 가고 상품을 등록할 수 있습니다. 이미 구매자로 가입하셨다면 1:1 문의로 알려주세요.</>],
      ['농장 이야기를 알리고 싶어요.', <>판매자 센터의 <Link to="/seller/stories">농부스토리</Link>에서 글과 사진으로 쓸 수 있습니다. 이야기 아래에 내 상품이 함께 나옵니다.</>],
      ['수수료는 얼마인가요?', '상품 금액의 10%이며 카드 수수료가 들어 있습니다. 배송비에는 수수료가 없습니다.'],
      ['판매한 돈은 언제 받나요?', <>배송이 끝난 날부터 3영업일이 지나면 정산합니다. 판매자 센터의 <Link to="/seller/settlement">정산</Link>에서 받을 계좌를 등록해주세요.</>],
    ],
  },
]

/** 자주 묻는 질문과 1:1 문의로 가는 길. 로그인하지 않아도 볼 수 있음 */
const SupportPage: React.FC = () => {
  const navigate = useNavigate()
  const contacts = [company.phone, company.email].filter(({ value }) => value)

  return (
    <IonPage>
      <WebNavigation />
      <PageContent>
        <header className="page-banner">
          <span className="season-circle" aria-hidden="true">💬</span>
          <div>
            <h1>고객지원</h1>
            <p>궁금한 점을 찾아보고, 해결되지 않으면 문의를 남겨주세요.</p>
          </div>
        </header>
        <div className="support">
          {groups.map(({ title, status, questions }) => (
            <section key={title} className={`status--${status}`}>
              <h2>{title}</h2>
              {questions.map(([question, answer]) => (
                <details key={question}>
                  <summary>{question}</summary>
                  <p>{answer}</p>
                </details>
              ))}
            </section>
          ))}
          <section className="support__ask">
            <h2>답을 찾지 못하셨나요?</h2>
            <p>1:1 문의를 남기시면 확인하고 답변드립니다. 로그인이 필요합니다.</p>
            {contacts.map(({ label, value }) => <p key={label}>{label}: {value}</p>)}
            <IonButton size="large" onClick={() => navigate('/my/inquiries')}>1:1 문의하기</IonButton>
          </section>
        </div>
      </PageContent>
    </IonPage>
  )
}

export default SupportPage
