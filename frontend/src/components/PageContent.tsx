import React, { type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { IonContent } from '@ionic/react'
import CompanyText from '@/legal/CompanyText'
import { company, type CompanyField } from '@/legal/company'
import './PageContent.css'

const shown: CompanyField[] = ['name', 'owner', 'businessNumber', 'salesNumber', 'address', 'phone', 'email', 'hosting']

/** 메뉴가 있는 화면의 본문. 맨 아래에 약관과 회사 정보를 보여줌 */
const PageContent: React.FC<{ children: ReactNode }> = ({ children }) => (
  <IonContent>
    <div className="page-content">
      <div className="page-content__main">{children}</div>
      <footer className="site-footer">
        <div>
          <nav aria-label="약관과 안내">
            <Link to="/about">회사소개</Link>
            <Link to="/terms">이용약관</Link>
            <Link to="/privacy"><strong>개인정보처리방침</strong></Link>
          </nav>
          <dl>
            {shown.map(field => (
              <div key={field}><dt>{company[field].label}</dt><dd><CompanyText field={field} blank="입력 전" /></dd></div>
            ))}
          </dl>
          <p>마켓온은 통신판매중개자이며 거래의 당사자가 아닙니다. 상품, 배송, 환불의 책임은 상품을 등록한 판매자에게 있습니다.</p>
        </div>
      </footer>
    </div>
  </IonContent>
)

export default PageContent
