import React from 'react'
import { useNavigate } from 'react-router-dom'
import { IonButton, IonIcon, IonPage } from '@ionic/react'
import { arrowForward } from 'ionicons/icons'
import PageContent from '@/components/PageContent'
import WebNavigation from '@/components/WebNavigation'
import './AboutPage.css'

const facts = [
  { number: '10%', label: '단일 중개 수수료' },
  { number: '1단계', label: '생산자 → 마켓온 → 소비자' },
  { number: '생산자', label: '판매 가격을 정하는 사람' },
]

const visions = [
  { icon: '🎯', title: '비전 (Vision)', text: '농부의 땀이 제값을 받는 세상을 만듭니다' },
  { icon: '🚀', title: '미션 (Mission)', text: '농·어민이 스스로 가격을 정하고\n소비자와 바로 만나는 직거래 장터를 운영합니다' },
]

const comparison = [
  { label: '가격 결정', before: '경매를 거쳐 정해짐', after: '생산자가 직접 결정' },
  { label: '유통 단계', before: '수집상·도매·중도매·소매 등 4~5단계', after: '생산자와 소비자를 바로 연결' },
  { label: '비용', before: '출하 수수료, 하역비, 운송비와 단계별 마진', after: '중개 수수료 10%, 광고비 강요 없음' },
  { label: '판매가 확인', before: '출하한 뒤에야 확인', after: '출하 전에 확정' },
]

const values = [
  { icon: '🤝', title: '농부가 정하는 가격', text: '키운 사람이 가장 잘 압니다. 판매 가격은 생산자가 직접 정합니다.' },
  { icon: '🔍', title: '단순하고 투명한 수수료', text: '등급별 수수료도, 광고비 강요도 없습니다. 중개 수수료 10% 하나입니다.' },
  { icon: '🌱', title: '현장을 아는 눈', text: '해마다 직접 심고 거둔 경험으로 작물의 품질과 출하 시기를 살핍니다.' },
  { icon: '🏡', title: '지역 농가와 함께', text: '제천과 단양·영월·충주 등 가까운 농가의 온라인 판로부터 넓혀 갑니다.' },
]

const roadmap = [
  { period: '2026년', title: '플랫폼 개발', text: '농가에서 자란 대표가 마켓온의 핵심 기능을 직접 개발' },
  { period: '2027년 상반기', title: '제천에서 시작', text: '농업회사법인 설립, 결제 기능 연동, 첫 농가 입점과 베타 서비스 오픈' },
  { period: '2027년 하반기', title: '바다까지 넓히기', text: '산지 어업인과 수산물 업체 입점 확대, 제철 농수산물 기획전' },
  { period: '2028년 이후', title: '더 빠른 정산', text: '생산자가 판매 대금을 더 빨리 받을 수 있도록 정산 기간 단축' },
]

const CardGrid: React.FC<{ items: typeof values }> = ({ items }) => (
  <div className="about-grid season-cycle">
    {items.map((item) => (
      <div key={item.title} className="about-card">
        <div className="about-card__icon season-circle" aria-hidden="true">{item.icon}</div>
        <h3>{item.title}</h3>
        <p>{item.text}</p>
      </div>
    ))}
  </div>
)

const AboutPage: React.FC = () => {
  const navigate = useNavigate()

  return (
    <IonPage>
      <WebNavigation />

      <PageContent>
        <header className="about-header">
          <h1>🌱 MarketOn 소개</h1>
          <p>{'10살부터 농사 현장을 지켜온 농가의 아들이 만드는\n농수산물 직거래 플랫폼입니다'}</p>
        </header>

        <section className="about-section about-story">
          <h2>👨‍🌾 마켓온을 만드는 이유</h2>
          <blockquote>
            “10살 때부터 밭에서 자랐습니다. 정직하게 흘린 농부의 땀방울이 제값을 받는 세상을 만들고 싶습니다.”
          </blockquote>
          <p>
            마켓온의 대표는 어린 시절부터 부모님을 도와 잎담배 농사를 시작했고, 브로콜리, 적채, 콜리플라워,
            고추를 해마다 직접 키우고 거두며 자랐습니다.
          </p>
          <p>
            일 년 내내 정성껏 키운 농산물도 출하할 때가 되어서야 가격을 알 수 있었습니다. 여러 유통 단계를
            거치는 동안 농가는 제값을 받기 어려웠고, 소비자는 비싸게 사야 했습니다.
          </p>
          <p>그래서 생산자가 스스로 가격을 정하고 소비자와 바로 만나는 마켓온을 직접 만들고 있습니다.</p>
        </section>

        <section className="about-section about-section--shaded">
          <div className="about-facts">
            {facts.map((item) => (
              <div key={item.label}>
                <strong>{item.number}</strong>
                <span>{item.label}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="about-section">
          <h2>💫 우리의 비전과 미션</h2>
          <CardGrid items={visions} />
        </section>

        <section className="about-section">
          <h2>⚖️ 무엇이 다른가요?</h2>
          <p>유통 단계를 줄여 생산자에게 더 많은 몫이 돌아가게 합니다</p>
          <table className="about-table">
            <thead>
              <tr>
                <th scope="col">구분</th>
                <th scope="col">일반적인 도매 유통</th>
                <th scope="col">마켓온</th>
              </tr>
            </thead>
            <tbody>
              {comparison.map((row) => (
                <tr key={row.label}>
                  <th scope="row">{row.label}</th>
                  <td>{row.before}</td>
                  <td>{row.after}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="about-note">마켓온은 통신판매중개 플랫폼으로, 상품은 입점한 생산자가 직접 판매합니다.</p>
        </section>

        <section className="about-section">
          <h2>⭐ 마켓온의 약속</h2>
          <CardGrid items={values} />
        </section>

        <section className="about-section">
          <h2>📅 앞으로의 계획</h2>
          <p>충청북도 제천에서 시작해 전국 산지로 넓혀 갑니다</p>
          <ol className="about-timeline season-cycle">
            {roadmap.map((item) => (
              <li key={item.period}>
                <div className="about-card">
                  <strong>{item.period}</strong>
                  <h3>{item.title}</h3>
                  <p>{item.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="about-section">
          <h2>🚀 함께할 생산자를 기다립니다</h2>
          <p>{'직접 키우고 잡은 농수산물을 제값에 팔고 싶으신가요?\n마켓온과 함께 시작해 보세요.'}</p>
          <IonButton size="large" shape="round" className="about-cta" onClick={() => navigate('/support')}>
            입점 문의하기
            <IonIcon icon={arrowForward} slot="end" />
          </IonButton>
        </section>
      </PageContent>
    </IonPage>
  )
}

export default AboutPage
