import React, { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  IonAlert,
  IonButton,
  IonButtons,
  IonCard,
  IonCardContent,
  IonCardHeader,
  IonCardTitle,
  IonContent,
  IonHeader,
  IonIcon,
  IonInput,
  IonItem,
  IonLabel,
  IonPage,
  IonText,
  IonTitle,
  IonToolbar
} from '@ionic/react'
import { eye, eyeOff, home, lockClosed, person } from 'ionicons/icons'
import { useAuth } from '@/contexts/AuthContext'

type FormData = { username: string; password: string }

const LoginPage: React.FC = () => {
  const { state, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const [formData, setFormData] = useState<FormData>({ username: '', password: '' })
  const [errors, setErrors] = useState<Partial<FormData>>({})
  const [showPassword, setShowPassword] = useState(false)
  const [alertMessage, setAlertMessage] = useState('')

  // 로그인되면 원래 가려던 화면으로, 없으면 홈으로 이동
  useEffect(() => {
    if (state.isAuthenticated) {
      const from = (location.state as any)?.from?.pathname || '/'
      navigate(from, { replace: true })
    }
  }, [state.isAuthenticated, navigate, location])

  const handleInputChange = (field: keyof FormData, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }))
    setErrors(prev => ({ ...prev, [field]: undefined }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    const newErrors: Partial<FormData> = {}
    if (!formData.username.trim()) newErrors.username = '아이디를 입력해주세요.'
    if (!formData.password) newErrors.password = '비밀번호를 입력해주세요.'
    setErrors(newErrors)
    if (newErrors.username || newErrors.password) return

    try {
      await login(formData.username, formData.password)
    } catch (error: any) {
      setAlertMessage(error.message || '로그인에 실패했습니다.')
    }
  }

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar>
          <IonTitle>로그인</IonTitle>
          <IonButtons slot="end">
            <IonButton aria-label="홈으로" onClick={() => navigate('/')}>
              <IonIcon icon={home} slot="icon-only" />
            </IonButton>
          </IonButtons>
        </IonToolbar>
      </IonHeader>

      <IonContent className="ion-padding">
        <div style={{
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          minHeight: '80vh'
        }}>
          <IonCard>
            <IonCardHeader>
              <IonCardTitle className="ion-text-center">
                MarketOn에 오신 것을 환영합니다
              </IonCardTitle>
            </IonCardHeader>

            <IonCardContent>
              <form onSubmit={handleSubmit}>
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
                    <small>{errors.username}</small>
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
                    <small>{errors.password}</small>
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
            </IonCardContent>
          </IonCard>
        </div>

        <IonAlert
          isOpen={!!alertMessage}
          onDidDismiss={() => setAlertMessage('')}
          header="로그인 실패"
          message={alertMessage}
          buttons={['확인']}
        />
      </IonContent>
    </IonPage>
  )
}

export default LoginPage
