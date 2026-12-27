import React, { useState } from 'react'
import { IonButton, IonInput, IonItem, IonLabel, IonText } from '@ionic/react'
import { useAuth } from '@/contexts/AuthContext'
import { getErrorMessage } from '@/utils/errors'

const fields = [
  { name: 'username', label: '아이디', type: 'text', autocomplete: 'username', placeholder: '영문, 숫자, 밑줄(_) 4~20자' },
  { name: 'email', label: '이메일', type: 'email', autocomplete: 'email', placeholder: '예: farmer@example.com' },
  { name: 'password', label: '비밀번호', type: 'password', autocomplete: 'new-password', placeholder: '8자 이상, 숫자만은 안 됨' },
  { name: 'password_confirm', label: '비밀번호 확인', type: 'password', autocomplete: 'new-password', placeholder: '한 번 더 입력하세요' },
] as const

type FormData = Record<typeof fields[number]['name'], string>

const emptyForm: FormData = { username: '', email: '', password: '', password_confirm: '' }

// 서버에 보내기 전에 알 수 있는 것만 확인. 중복과 약한 비밀번호는 서버가 알려줌
const validate = (form: FormData): Partial<FormData> => {
  const errors: Partial<FormData> = {}
  if (!/^[A-Za-z0-9_]{4,20}$/.test(form.username)) errors.username = '아이디는 영문, 숫자, 밑줄(_)로 4~20자여야 합니다.'
  if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) errors.email = '이메일 주소를 정확히 입력해주세요.'
  if (form.password.length < 8) errors.password = '비밀번호는 8자 이상이어야 합니다.'
  if (form.password !== form.password_confirm) errors.password_confirm = '비밀번호가 서로 다릅니다.'
  return errors
}

/** 회원가입 입력란. 가입하면 바로 로그인됨 */
const RegisterPanel: React.FC = () => {
  const { state, register } = useAuth()
  const [form, setForm] = useState(emptyForm)
  const [errors, setErrors] = useState<Partial<FormData>>({})
  const [formError, setFormError] = useState('')

  const handleChange = (name: keyof FormData, value: string) => {
    setForm(prev => ({ ...prev, [name]: value }))
    setErrors(prev => ({ ...prev, [name]: undefined }))
    setFormError('')
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (state.isLoading) return

    const problems = validate(form)
    setErrors(problems)
    setFormError('')
    if (Object.keys(problems).length > 0) return

    try {
      await register({ ...form, email: form.email.trim() })
    } catch (error: any) {
      // 서버가 칸마다 알려준 이유는 그 칸 아래에, 나머지는 버튼 위에 보여줌
      const data = error.response?.status === 400 ? error.response.data : {}
      const fromServer: Partial<FormData> = {}
      fields.forEach(({ name }) => {
        if (Array.isArray(data[name])) fromServer[name] = data[name].join(' ')
      })
      setErrors(fromServer)
      if (Object.keys(fromServer).length === 0) setFormError(getErrorMessage(error))
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      {fields.map(({ name, label, type, autocomplete, placeholder }) => (
        <React.Fragment key={name}>
          <IonItem>
            <IonLabel position="stacked">{label}</IonLabel>
            <IonInput
              type={type}
              aria-label={label}
              autocomplete={autocomplete}
              autocapitalize="off"
              value={form[name]}
              onIonInput={e => handleChange(name, e.detail.value || '')}
              placeholder={placeholder}
              disabled={state.isLoading}
            />
          </IonItem>
          {errors[name] && (
            <IonText color="danger" className="ion-padding-start">
              <small role="alert">{errors[name]}</small>
            </IonText>
          )}
        </React.Fragment>
      ))}

      {formError && (
        <IonText color="danger">
          <p role="alert" className="ion-text-center">{formError}</p>
        </IonText>
      )}

      <IonButton expand="block" type="submit" className="ion-margin-top" disabled={state.isLoading}>
        {state.isLoading ? '가입하는 중...' : '가입하기'}
      </IonButton>
    </form>
  )
}

export default RegisterPanel
