import React, { useState } from 'react'
import { IonButton, IonInput, IonItem, IonLabel, IonText } from '@ionic/react'
import { authApi, type RegisterRequest, type SocialProvider, type SocialSignup } from '@/api/auth'
import AddressFields from '@/components/AddressFields'
import ConsentFields, { emptyConsents, validateConsents } from '@/components/ConsentFields'
import FieldError from '@/components/FieldError'
import PhoneVerifyField from '@/components/PhoneVerifyField'
import { useAuth } from '@/contexts/AuthContext'
import { getErrorMessage } from '@/utils/errors'
import './RegisterPanel.css'

type FieldName = keyof RegisterRequest
type Errors = Partial<Record<FieldName, string>>

const emptyForm: RegisterRequest = {
  member_type: 'buyer',
  username: '',
  email: '',
  password: '',
  password_confirm: '',
  phone_token: '',
  postal_code: '',
  address: '',
  address_detail: '',
  ...emptyConsents,
}

const memberTypes = [
  { value: 'buyer', label: '구매자', hint: '농산물을 삽니다' },
  { value: 'seller', label: '판매자', hint: '농산물을 팝니다' },
] as const

const accountFields = [
  { name: 'username', label: '아이디', type: 'text', autocomplete: 'username', placeholder: '영문, 숫자, 밑줄(_) 4~20자' },
  { name: 'email', label: '이메일', type: 'email', autocomplete: 'email', placeholder: '예: farmer@example.com' },
  { name: 'password', label: '비밀번호', type: 'password', autocomplete: 'new-password', placeholder: '8자 이상, 숫자만은 안 됨' },
  { name: 'password_confirm', label: '비밀번호 확인', type: 'password', autocomplete: 'new-password', placeholder: '한 번 더 입력하세요' },
] as const

// 서버에 보내기 전에 알 수 있는 것만 확인. 중복과 약한 비밀번호는 서버가 알려줌
const validateAccount = (form: RegisterRequest): Errors => {
  const errors: Errors = {}
  if (!/^[A-Za-z0-9_]{4,20}$/.test(form.username)) errors.username = '아이디는 영문, 숫자, 밑줄(_)로 4~20자여야 합니다.'
  if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) errors.email = '이메일 주소를 정확히 입력해주세요.'
  if (form.password.length < 8) errors.password = '비밀번호는 8자 이상이어야 합니다.'
  if (form.password !== form.password_confirm) errors.password_confirm = '비밀번호가 서로 다릅니다.'
  return errors
}

const validateMember = (form: RegisterRequest): Errors => {
  const errors: Errors = validateConsents(form)
  if (!form.phone_token) errors.phone_token = '휴대폰번호를 인증해주세요.'
  if (!/^\d{5}$/.test(form.postal_code) || !form.address.trim()) errors.address = '주소 찾기로 주소를 입력해주세요.'
  return errors
}

interface RegisterPanelProps {
  memberType?: 'buyer' | 'seller'
  /** 구글·카카오로 처음 로그인한 사람. 아이디와 비밀번호는 묻지 않고, 이메일은 모를 때만 물음 */
  social?: SocialSignup & { provider: SocialProvider }
  onDone?: () => void
}

/** 회원가입 입력란. 가입하면 바로 로그인됨 */
const RegisterPanel: React.FC<RegisterPanelProps> = ({ memberType = 'buyer', social, onDone }) => {
  const { state, register, signIn } = useAuth()
  const [form, setForm] = useState<RegisterRequest>({ ...emptyForm, member_type: memberType })
  const [errors, setErrors] = useState<Errors>({})
  const [formError, setFormError] = useState('')

  const visibleFields = accountFields.filter(({ name }) => !social || (name === 'email' && !social.email))

  const change = (values: Partial<RegisterRequest>) => {
    setForm(prev => ({ ...prev, ...values }))
    setErrors(prev => {
      const next = { ...prev }
      Object.keys(values).forEach(name => delete next[name as FieldName])
      return next
    })
    setFormError('')
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (state.isLoading) return

    const accountProblems = validateAccount(form)
    const problems = validateMember(form)
    visibleFields.forEach(({ name }) => {
      if (accountProblems[name]) problems[name] = accountProblems[name]
    })
    setErrors(problems)
    setFormError('')
    if (Object.keys(problems).length > 0) {
      setFormError('입력하지 않았거나 잘못된 칸이 있습니다.')
      return
    }

    try {
      if (social) {
        const { username, password, password_confirm, email, ...rest } = form
        await signIn(() => authApi.socialRegister(social.provider, {
          signup_token: social.signup_token, email: social.email || email.trim(), ...rest }))
      } else {
        await register({ ...form, email: form.email.trim() })
      }
      onDone?.()
    } catch (error: any) {
      // 서버가 칸마다 알려준 이유는 그 칸 아래에, 나머지는 버튼 위에 보여줌
      const data = error.response?.status === 400 ? error.response.data : {}
      const fromServer: Errors = {}
      ;(Object.keys(emptyForm) as FieldName[]).forEach((name) => {
        if (Array.isArray(data[name])) fromServer[name] = data[name].join(' ')
      })
      // 증표가 만료되었으면 휴대폰 인증부터 다시
      if (fromServer.phone_token) setForm(prev => ({ ...prev, phone_token: '' }))
      setErrors(fromServer)
      setFormError(Array.isArray(data.signup_token ?? data.legal_version) ? (data.signup_token ?? data.legal_version).join(' ') : Object.keys(fromServer).length > 0 ? '입력한 내용을 다시 확인해주세요.' : getErrorMessage(error))
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <fieldset className="register-type" disabled={state.isLoading}>
        <legend>회원 종류</legend>
        {memberTypes.map(({ value, label, hint }) => (
          <label key={value}>
            <input
              type="radio"
              name="member_type"
              value={value}
              checked={form.member_type === value}
              onChange={() => change({ member_type: value })}
            />
            <span>{label}<small>{hint}</small></span>
          </label>
        ))}
      </fieldset>
      {form.member_type === 'seller' && (
        <p className="register-notice">가입 후 관리자가 승인하면 상품을 등록할 수 있습니다. 승인 전에도 구매자로 이용할 수 있습니다.</p>
      )}

      {visibleFields.map(({ name, label, type, autocomplete, placeholder }) => (
        <React.Fragment key={name}>
          <IonItem>
            <IonLabel position="stacked">{label}</IonLabel>
            <IonInput
              type={type}
              aria-label={label}
              autocomplete={autocomplete}
              autocapitalize="off"
              value={form[name]}
              onIonInput={e => change({ [name]: e.detail.value || '' })}
              placeholder={placeholder}
              disabled={state.isLoading}
            />
          </IonItem>
          <FieldError message={errors[name]} />
        </React.Fragment>
      ))}

      <PhoneVerifyField
        verified={!!form.phone_token}
        onChange={phone_token => change({ phone_token })}
        error={errors.phone_token}
        disabled={state.isLoading}
      />

      <AddressFields value={form} onChange={change} errors={errors} disabled={state.isLoading} />

      <ConsentFields value={form} onChange={change} errors={errors} disabled={state.isLoading} />

      {formError && (
        <IonText color="danger">
          <p role="alert" className="ion-text-center">{formError}</p>
        </IonText>
      )}

      <IonButton expand="block" type="submit" className="ion-margin-top" disabled={state.isLoading}>
        {state.isLoading ? '가입하는 중...' : form.member_type === 'seller' ? '판매자로 가입하기' : '가입하기'}
      </IonButton>
    </form>
  )
}

export default RegisterPanel
