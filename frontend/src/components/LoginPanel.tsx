import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { IonButton, IonIcon, IonInput, IonItem, IonLabel, IonText } from '@ionic/react'
import { eye, eyeOff, lockClosed, person } from 'ionicons/icons'
import { useAuth } from '@/contexts/AuthContext'

type FormData = { username: string; password: string }

/** 로그인 입력란. 로그인 창(LoginModal)과 로그인 화면(LoginPage)이 함께 씀 */
const LoginPanel: React.FC = () => {
  const { state, login } = useAuth()

  const [formData, setFormData] = useState<FormData>({ username: '', password: '' })
  const [errors, setErrors] = useState<Partial<FormData>>({})
  const [loginError, setLoginError] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  const handleInputChange = (field: keyof FormData, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }))
    setErrors(prev => ({ ...prev, [field]: undefined }))
    setLoginError('')
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (state.isLoading) return

    const newErrors: Partial<FormData> = {}
    if (!formData.username.trim()) newErrors.username = '아이디를 입력해주세요.'
    if (!formData.password) newErrors.password = '비밀번호를 입력해주세요.'
    setErrors(newErrors)
    setLoginError('')
    if (newErrors.username || newErrors.password) return

    try {
      await login(formData.username, formData.password)
    } catch (error: any) {
      setLoginError(error.message || '로그인에 실패했습니다.')
    }
  }

  return (
    <>
      <form onSubmit={handleSubmit} noValidate>
        <IonItem>
          <IonIcon icon={person} slot="start" />
          <IonLabel position="stacked">아이디</IonLabel>
          <IonInput
            type="text"
            aria-label="아이디"
            autocomplete="username"
            autocapitalize="off"
            value={formData.username}
            onIonInput={e => handleInputChange('username', e.detail.value || '')}
            placeholder="아이디를 입력하세요"
            disabled={state.isLoading}
          />
        </IonItem>
        {errors.username && (
          <IonText color="danger" className="ion-padding-start">
            <small role="alert">{errors.username}</small>
          </IonText>
        )}

        <IonItem>
          <IonIcon icon={lockClosed} slot="start" />
          <IonLabel position="stacked">비밀번호</IonLabel>
          <IonInput
            type={showPassword ? 'text' : 'password'}
            aria-label="비밀번호"
            autocomplete="current-password"
            value={formData.password}
            onIonInput={e => handleInputChange('password', e.detail.value || '')}
            placeholder="비밀번호를 입력하세요"
            disabled={state.isLoading}
          />
          <IonButton
            fill="clear"
            slot="end"
            aria-label={showPassword ? '비밀번호 숨기기' : '비밀번호 보기'}
            onClick={() => setShowPassword(prev => !prev)}
          >
            <IonIcon icon={showPassword ? eyeOff : eye} slot="icon-only" />
          </IonButton>
        </IonItem>
        {errors.password && (
          <IonText color="danger" className="ion-padding-start">
            <small role="alert">{errors.password}</small>
          </IonText>
        )}

        {loginError && (
          <IonText color="danger">
            <p role="alert" className="ion-text-center">{loginError}</p>
          </IonText>
        )}

        <IonButton
          expand="block"
          type="submit"
          className="ion-margin-top"
          disabled={state.isLoading}
        >
          {state.isLoading ? '로그인 중...' : '로그인'}
        </IonButton>
      </form>

      <div className="ion-text-center ion-margin-top">
        <IonText color="medium">
          계정이 없으신가요?{' '}
          <Link to="/register" style={{ textDecoration: 'none' }}>회원가입</Link>
        </IonText>
      </div>
    </>
  )
}

export default LoginPanel
