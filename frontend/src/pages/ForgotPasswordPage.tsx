import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { IonButton, IonInput, IonItem, IonLabel } from '@ionic/react'
import { authApi } from '@/api/auth'
import AccountCard from '@/components/AccountCard'
import FieldError from '@/components/FieldError'
import { getErrorMessage } from '@/utils/errors'

/** 가입한 이메일로 비밀번호를 새로 정하는 링크를 받는 화면 */
const ForgotPasswordPage: React.FC = () => {
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState<{ email: string; testMode: boolean } | null>(null)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (busy) return
    const address = email.trim()
    if (!address) {
      setError('이메일을 입력해주세요.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const { test_mode } = await authApi.requestPasswordReset(address)
      setSent({ email: address, testMode: !!test_mode })
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AccountCard title="비밀번호 찾기" heading={sent ? '메일을 확인해주세요' : '비밀번호를 잊으셨나요?'}>
      {sent ? (
        <div role="status">
          <p>
            <strong>{sent.email}</strong>이 가입한 이메일이면 비밀번호를 새로 정하는 링크를 보냈습니다.
            링크는 한 시간 동안 한 번만 쓸 수 있습니다.
          </p>
          <p>메일이 안 보이면 스팸함을 보거나, 가입할 때 쓴 이메일이 맞는지 확인해주세요.</p>
          {sent.testMode && (
            <p className="account-note">
              지금은 개발용이라 메일을 실제로 보내지 않습니다. 메일 내용은 백엔드 터미널에 나옵니다.
            </p>
          )}
          <IonButton expand="block" fill="outline" className="ion-margin-top" onClick={() => setSent(null)}>
            다른 이메일로 받기
          </IonButton>
        </div>
      ) : (
        <form onSubmit={submit} noValidate>
          <p>가입할 때 쓴 이메일을 입력해주세요. 비밀번호를 새로 정하는 링크를 보내드립니다. 아이디도 메일에 적혀 있습니다.</p>
          <IonItem>
            <IonLabel position="stacked">이메일</IonLabel>
            <IonInput
              type="email"
              aria-label="이메일"
              autocomplete="email"
              autocapitalize="off"
              maxlength={254}
              value={email}
              onIonInput={(e) => {
                setEmail(e.detail.value || '')
                setError('')
              }}
              placeholder="예: farmer@example.com"
              disabled={busy}
            />
          </IonItem>
          {error && <FieldError message={error} />}
          <IonButton expand="block" type="submit" className="ion-margin-top" disabled={busy}>
            {busy ? '보내는 중...' : '링크 받기'}
          </IonButton>
        </form>
      )}
      <p className="ion-text-center"><Link to="/login">로그인으로 돌아가기</Link></p>
    </AccountCard>
  )
}

export default ForgotPasswordPage
