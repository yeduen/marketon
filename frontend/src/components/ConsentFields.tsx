import React, { type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { Consents } from '@/api/auth'
import FieldError from '@/components/FieldError'
import './ConsentFields.css'

type ConsentName = keyof Consents

interface ConsentCheckProps {
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
  required?: boolean
  /** 약관 전체를 볼 수 있는 주소. 입력하던 내용이 사라지지 않게 새 탭으로 엶 */
  href?: string
  error?: string
  disabled?: boolean
  /** 접어 두는 설명 */
  children?: ReactNode
}

/** 동의 칸 하나. 회원가입과 주문하기가 함께 씀 */
export const ConsentCheck: React.FC<ConsentCheckProps> = ({
  label, checked, onChange, required = false, href, error, disabled, children,
}) => (
  <div className="consent">
    <div className="consent__line">
      <label>
        <input
          type="checkbox"
          checked={checked}
          onChange={event => onChange(event.target.checked)}
          disabled={disabled}
          aria-invalid={!!error}
        />
        <span>{label} <em>({required ? '필수' : '선택'})</em></span>
      </label>
      {href && <Link to={href} target="_blank" aria-label={`${label} 전체 보기, 새 탭`}>전체 보기</Link>}
    </div>
    {children && <details><summary>자세히</summary>{children}</details>}
    <FieldError message={error} />
  </div>
)

export const emptyConsents: Consents = { agree_age: false, agree_terms: false, agree_privacy: false, agree_marketing: false }

/** 필수인데 동의하지 않은 칸 */
export const validateConsents = (consents: Consents): Partial<Record<ConsentName, string>> => {
  const errors: Partial<Record<ConsentName, string>> = {}
  if (!consents.agree_age) errors.agree_age = '만 14세 이상만 가입할 수 있습니다.'
  if (!consents.agree_terms) errors.agree_terms = '이용약관에 동의해주세요.'
  if (!consents.agree_privacy) errors.agree_privacy = '개인정보 수집·이용에 동의해주세요.'
  return errors
}

interface ConsentFieldsProps {
  value: Consents
  onChange: (values: Partial<Consents>) => void
  errors: Partial<Record<ConsentName, string>>
  disabled?: boolean
}

/** 가입할 때 받는 동의 */
const ConsentFields: React.FC<ConsentFieldsProps> = ({ value, onChange, errors, disabled }) => {
  const field = (name: ConsentName) => ({
    checked: value[name], onChange: (checked: boolean) => onChange({ [name]: checked }), error: errors[name], disabled,
  })
  const all = Object.values(value).every(Boolean)

  return (
    <fieldset className="consents">
      <legend>약관 동의</legend>
      <label className="consents__all">
        <input
          type="checkbox"
          checked={all}
          onChange={() => onChange({ agree_age: !all, agree_terms: !all, agree_privacy: !all, agree_marketing: !all })}
          disabled={disabled}
        />
        <span>모두 동의 <small>선택인 광고 수신도 함께 동의합니다</small></span>
      </label>
      <ConsentCheck label="만 14세 이상입니다" required {...field('agree_age')} />
      <ConsentCheck label="이용약관" required href="/terms" {...field('agree_terms')} />
      <ConsentCheck label="개인정보 수집·이용" required href="/privacy" {...field('agree_privacy')}>
        <dl>
          <dt>모으는 정보</dt>
          <dd>아이디, 비밀번호, 이메일, 휴대폰번호, 주소. 구글이나 카카오로 가입하면 그 회원번호와 이름</dd>
          <dt>쓰는 곳</dt>
          <dd>본인 확인, 로그인, 주문과 배송, 중요한 안내, 문의 답변</dd>
          <dt>보관하는 기간</dt>
          <dd>탈퇴할 때까지. 법에서 보관하라고 정한 거래 기록은 최대 5년</dd>
        </dl>
        <p>동의하지 않을 수 있지만, 가입과 주문에 꼭 필요한 정보라 동의하지 않으면 이용할 수 없습니다.</p>
      </ConsentCheck>
      <ConsentCheck label="광고 정보 수신" {...field('agree_marketing')}>
        <dl>
          <dt>쓰는 정보</dt>
          <dd>이메일, 휴대폰번호</dd>
          <dt>쓰는 곳</dt>
          <dd>할인, 이벤트, 새 상품 소식을 이메일과 문자로 보내기</dd>
          <dt>보관하는 기간</dt>
          <dd>탈퇴하거나 동의를 거둘 때까지</dd>
        </dl>
        <p>동의하지 않아도 마켓온을 똑같이 이용할 수 있고, 마이페이지에서 언제든 바꿀 수 있습니다.</p>
      </ConsentCheck>
    </fieldset>
  )
}

export default ConsentFields
