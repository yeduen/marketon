import React from 'react'
import { useNavigate } from 'react-router-dom'
import { IonButton, IonContent, IonIcon, IonPage } from '@ionic/react'
import { arrowForward } from 'ionicons/icons'
import WebNavigation from '@/components/WebNavigation'
import './AboutPage.css'

const visions = [
  { icon: '🎯', title: '비전 (Vision)', text: '"농부와 소비자를 연결하여 대한민국 농업의 미래를 만들어갑니다"' },
  { icon: '🚀', title: '미션 (Mission)', text: '"신선하고 안전한 농산물을 합리적인 가격으로 제공하여\n모두가 건강한 식생활을 누릴 수 있도록 합니다"' },
]

const values = [
  { icon: '🌱', title: '신선함', text: '산지에서 직접 배송되는 최고 품질의 신선한 농산물' },
  { icon: '🤝', title: '신뢰성', text: '엄격한 품질 관리와 투명한 거래로 쌓은 신뢰' },
  { icon: '💚', title: '친환경', text: '지속가능한 농업과 환경 보호를 위한 노력' },
  { icon: '👨‍🌾', title: '농부 지원', text: '농부의 권익 보호와 안정적인 소득 보장' },
  { icon: '🏆', title: '품질 우선', text: '최고 품질의 농산물만을 엄선하여 제공' },
  { icon: '❤️', title: '고객 만족', text: '고객의 만족을 최우선으로 하는 서비스 제공' },
]

const history = [
  { year: '2020년', title: 'MarketOn 설립', text: '농부와 소비자를 직접 연결하는 플랫폼 구상 및 회사 설립' },
  { year: '2021년', title: '베타 서비스 시작', text: '경기도 지역 농부들과 함께 베타 서비스 시작, 초기 사용자 확보' },
  { year: '2022년', title: '전국 서비스 확장', text: '전국 주요 도시로 서비스 확장, 농부 등록 수 1,000명 돌파' },
  { year: '2023년', title: '기술 혁신 및 성장', text: 'AI 기반 품질 관리 시스템 도입, 모바일 앱 출시, 사용자 10만명 돌파' },
  { year: '2024년', title: '업계 선도자로 도약', text: '농산물 직거래 플랫폼 1위 달성, 농부 5,000명, 사용자 50만명 돌파' },
]

const stats = [
  { number: '5,000+', label: '등록된 농부' },
  { number: '50만+', label: '활성 사용자' },
  { number: '100만+', label: '총 거래 건수' },
  { number: '98%', label: '고객 만족도' },
  { number: '4.9/5.0', label: '앱 평점' },
  { number: '15개', label: '서비스 지역' },
]

const contacts = [
  { icon: '📍', title: '주소', text: '서울특별시 강남구 테헤란로 123\nMarketOn 빌딩 15층' },
  { icon: '📞', title: '전화번호', text: '고객센터: 1588-1234\n팩스: 02-1234-5678' },
  { icon: '✉️', title: '이메일', text: '고객문의: help@marketon.co.kr\n비즈니스: business@marketon.co.kr' },
  { icon: '🌐', title: '웹사이트', text: '메인: www.marketon.co.kr\n모바일: m.marketon.co.kr' },
  { icon: '⏰', title: '운영시간', text: '고객센터: 평일 09:00-18:00\n주말: 10:00-17:00' },
  { icon: '💬', title: '소셜미디어', text: '인스타그램: @marketon_kr\n페이스북: MarketOn Korea' },
]

const CardGrid: React.FC<{ items: typeof values }> = ({ items }) => (
  <div className="about-grid">
    {items.map((item) => (
      <div key={item.title} className="about-card">
        <div className="about-card__icon" aria-hidden="true">{item.icon}</div>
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

      <IonContent>
        <header className="about-header">
          <h1>🌱 MarketOn 소개</h1>
          <p>{'농부와 소비자를 직접 연결하여 신선하고 건강한 농산물을 제공하는\n대한민국 최고의 농산물 직거래 플랫폼입니다'}</p>
        </header>

        <section className="about-section">
          <h2>💫 우리의 비전과 미션</h2>
          <p>MarketOn은 농업의 지속가능한 발전과 소비자의 건강한 식생활을 위해 노력합니다</p>
          <CardGrid items={visions} />
        </section>

        <section className="about-section">
          <h2>⭐ 핵심 가치</h2>
          <p>MarketOn이 추구하는 6가지 핵심 가치입니다</p>
          <CardGrid items={values} />
        </section>

        <section className="about-section">
          <h2>📅 회사 연혁</h2>
          <p>MarketOn의 성장 과정을 시간순으로 살펴보세요</p>
          <ol className="about-timeline">
            {history.map((item) => (
              <li key={item.year}>
                <div className="about-card">
                  <strong>{item.year}</strong>
                  <h3>{item.title}</h3>
                  <p>{item.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="about-section about-section--shaded">
          <h2>📊 주요 성과</h2>
          <p>MarketOn이 이룬 놀라운 성과들을 확인해보세요</p>
          <div className="about-stats">
            {stats.map((item) => (
              <div key={item.label}>
                <strong>{item.number}</strong>
                <span>{item.label}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="about-section">
          <h2>📞 연락처</h2>
          <p>MarketOn과 소통하고 싶으시다면 언제든 연락주세요</p>
          <CardGrid items={contacts} />
        </section>

        <section className="about-section">
          <h2>🚀 함께 성장해요!</h2>
          <p>{'MarketOn과 함께 농업의 미래를 만들어가고 싶으신가요?\n농부 등록, 파트너십, 채용 등 다양한 기회를 확인해보세요.'}</p>
          <IonButton size="large" shape="round" className="about-cta" onClick={() => navigate('/support')}>
            파트너십 문의하기
            <IonIcon icon={arrowForward} slot="end" />
          </IonButton>
        </section>
      </IonContent>
    </IonPage>
  )
}

export default AboutPage
