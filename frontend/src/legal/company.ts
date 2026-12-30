/**
 * 사이트 맨 아래와 약관에 들어가는 회사 정보. 빈 따옴표 안에 적으면 모든 곳에 함께 나옴.
 * 비어 있으면 화면에 [상호]처럼 칸 이름이 표시되고, 약관 위에 초안이라는 안내가 붙음
 */
export const company = {
  name: { label: '상호', value: '' },
  owner: { label: '대표자', value: '' },
  businessNumber: { label: '사업자등록번호', value: '' },
  salesNumber: { label: '통신판매업 신고번호', value: '' },
  address: { label: '사업장 주소', value: '' },
  phone: { label: '고객센터 전화', value: '' },
  email: { label: '이메일', value: '' },
  privacyOfficer: { label: '개인정보 보호책임자', value: '' },
  hosting: { label: '서버 제공 회사', value: '' },
  sms: { label: '문자 발송 회사', value: '' },
  mail: { label: '메일 발송 회사', value: '' },
}

export type CompanyField = keyof typeof company

export const isDraft = Object.values(company).some(({ value }) => !value)
