import React, { useState } from 'react'
import { useLocation } from 'react-router-dom'
import { IonText } from '@ionic/react'
import type { SocialProvider } from '@/api/auth'
import { getErrorMessage } from '@/utils/errors'
import { startSocialLogin } from '@/utils/socialLogin'
import './SocialLoginButtons.css'

/** 구글·카카오 로그인 화면으로 보내는 버튼. returnTo가 없으면 로그인한 뒤 보던 화면으로 돌아옴 */
const SocialLoginButtons: React.FC<{ returnTo?: string }> = ({ returnTo }) => {
  const { pathname, search } = useLocation()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const start = async (provider: SocialProvider) => {
    setBusy(true)
    setError('')
    try {
      await startSocialLogin(provider, returnTo ?? pathname + search)
    } catch (err) {
      setError(getErrorMessage(err))
    }
    // 로그인 화면에서 뒤로 돌아왔을 때도 다시 누를 수 있게 함
    setBusy(false)
  }

  return (
    <>
      <button type="button" className="social-login__button" disabled={busy} onClick={() => start('google')}>
        <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
          <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
          <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
          <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
          <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
        </svg>
        Google 계정으로 계속하기
      </button>
      <button type="button" className="social-login__button social-login__button--kakao" disabled={busy} onClick={() => start('kakao')}>
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
          <path fill="#000" d="M12 3C6.48 3 2 6.54 2 10.9c0 2.82 1.87 5.29 4.68 6.69l-.95 3.5c-.08.31.27.56.54.38l4.18-2.77c.51.05 1.03.08 1.55.08 5.52 0 10-3.54 10-7.88S17.52 3 12 3z" />
        </svg>
        카카오 로그인
      </button>
      {error && (
        <IonText color="danger">
          <p role="alert" className="ion-text-center">{error}</p>
        </IonText>
      )}
    </>
  )
}

export default SocialLoginButtons
