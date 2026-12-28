import React, { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  IonCard,
  IonCardContent,
  IonCardHeader,
  IonCardTitle,
  IonContent,
  IonHeader,
  IonPage,
  IonSpinner,
  IonText,
  IonTitle,
  IonToolbar
} from '@ionic/react'
import { authApi, type SocialProvider, type SocialSignup } from '@/api/auth'
import SocialLoginButtons from '@/components/SocialLoginButtons'
import RegisterPanel from '@/components/RegisterPanel'
import { useAuth } from '@/contexts/AuthContext'
import { getErrorMessage } from '@/utils/errors'
import { getSocialReturnPath, providerNames, readSocialCode } from '@/utils/socialLogin'

/** 구글·카카오 로그인을 마치고 돌아오는 화면. 회원이면 바로 로그인되고, 처음이면 나머지 정보를 입력함 */
const SocialCallbackPage: React.FC<{ provider: SocialProvider }> = ({ provider }) => {
  const { state, signIn } = useAuth()
  const navigate = useNavigate()
  const { search } = useLocation()
  // code는 한 번만 쓸 수 있어 두 번 보내지 않게 함
  const started = useRef(false)
  const [signup, setSignup] = useState<SocialSignup>()
  const [error, setError] = useState('')
  const returnTo = getSocialReturnPath()

  useEffect(() => {
    // 저장된 로그인을 확인하는 일이 끝난 뒤에 시작해야 새 로그인이 지워지지 않음
    if (started.current || state.isLoading) return
    started.current = true

    const finish = async () => {
      let code: string
      try {
        code = readSocialCode(provider, search)
      } catch (err: any) {
        setError(err.message)
        return
      }
      try {
        const result = await authApi.socialLogin(provider, code)
        if ('signup_token' in result) {
          setSignup(result)
        } else {
          await signIn(async () => result)
          navigate(returnTo, { replace: true })
        }
      } catch (err) {
        setError(getErrorMessage(err))
      }
    }
    finish()
  }, [state.isLoading, provider, search, signIn, navigate, returnTo])

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar>
          <IonTitle>{signup ? '회원가입' : `${providerNames[provider]} 로그인`}</IonTitle>
        </IonToolbar>
      </IonHeader>

      <IonContent className="ion-padding">
        <IonCard className="social-login__card">
          <IonCardHeader>
            <IonCardTitle className="ion-text-center">
              {signup ? '거의 다 됐습니다' : error ? '로그인하지 못했습니다' : '로그인하는 중입니다'}
            </IonCardTitle>
          </IonCardHeader>
          <IonCardContent>
            {signup ? (
              <>
                <p className="ion-text-center ion-margin-bottom">
                  {signup.email || `${providerNames[provider]}${signup.name && ` ${signup.name}님`}`} 계정으로 가입합니다.<br />아래 정보만 입력하면 끝납니다.
                </p>
                <RegisterPanel social={{ ...signup, provider }} onDone={() => navigate(returnTo, { replace: true })} />
              </>
            ) : error ? (
              <>
                <IonText color="danger">
                  <p role="alert" className="ion-text-center ion-margin-bottom">{error}</p>
                </IonText>
                <SocialLoginButtons returnTo={returnTo} />
                <p className="ion-text-center ion-margin-top">
                  <Link to="/login" replace>아이디로 로그인</Link>
                </p>
              </>
            ) : (
              <div className="ion-text-center" role="status" aria-label="로그인하는 중">
                <IonSpinner />
              </div>
            )}
          </IonCardContent>
        </IonCard>
      </IonContent>
    </IonPage>
  )
}

export default SocialCallbackPage
