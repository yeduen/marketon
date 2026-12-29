import React, { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { IonButton, IonInput, IonItem, IonLabel } from '@ionic/react'
import { authApi } from '@/api/auth'
import AccountCard from '@/components/AccountCard'
import FieldError from '@/components/FieldError'
import { useAuth } from '@/contexts/AuthContext'
import { getErrorMessage } from '@/utils/errors'

const fields = [
  { name: 'password', label: '새 비밀번호 (8자 이상)' },
  { name: 'password_confirm', label: '새 비밀번호 한 번 더' },
] as const

/** 메일의 링크로 들어와 새 비밀번호를 정하는 화면 */
const ResetPasswordPage: React.FC = () => {
  const { logout } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const uid = params.get('uid') || ''
  const token = params.get('token') || ''
  const [form, setForm] = useState({ password: '', password_confirm: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  // 링크가 잘못됐으면 비밀번호를 고쳐도 소용없어 입력란 대신 다시 받는 버튼을 보여줌
  const [badLink, setBadLink] = useState(!uid || !token)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (busy) return
    if (!form.password || !form.password_confirm) {
      setError('새 비밀번호를 두 칸 모두 입력해주세요.')
      return
    }
    setBusy(true)
    setError('')
    try {
      await authApi.resetPassword({ uid, token, ...form })
      // 이 브라우저에 남은 로그인도 정리하고 새 비밀번호로 다시 로그인하게 함
      logout()
      setDone(true)
    } catch (err: any) {
      if (err.response?.status === 400 && err.response.data?.detail) setBadLink(true)
      else setError(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  if (done) {
    return (
      <AccountCard title="새 비밀번호" heading="비밀번호를 바꿨습니다">
        <p role="status">다른 기기에 남아 있던 로그인은 모두 끊었습니다. 새 비밀번호로 로그인해주세요.</p>
        <IonButton expand="block" className="ion-margin-top" onClick={() => navigate('/login')}>로그인</IonButton>
      </AccountCard>
    )
  }

  if (badLink) {
    return (
      <AccountCard title="새 비밀번호" heading="쓸 수 없는 링크입니다">
        <p role="alert">링크를 받은 지 한 시간이 지났거나 이미 쓴 링크입니다. 메일을 다시 받아주세요.</p>
        <IonButton expand="block" className="ion-margin-top" onClick={() => navigate('/password/forgot')}>메일 다시 받기</IonButton>
      </AccountCard>
    )
  }

  return (
    <AccountCard title="새 비밀번호" heading="새 비밀번호를 정해주세요">
      <form onSubmit={submit} noValidate>
        {fields.map(({ name, label }) => (
          <IonItem key={name}>
            <IonLabel position="stacked">{label}</IonLabel>
            <IonInput
              type="password"
              aria-label={label}
              autocomplete="new-password"
              maxlength={128}
              value={form[name]}
              onIonInput={(e) => {
                const value = e.detail.value || ''
                setError('')
                setForm(prev => ({ ...prev, [name]: value }))
              }}
              disabled={busy}
            />
          </IonItem>
        ))}
        {error && <FieldError message={error} />}
        <IonButton expand="block" type="submit" className="ion-margin-top" disabled={busy}>
          {busy ? '바꾸는 중...' : '비밀번호 바꾸기'}
        </IonButton>
      </form>
    </AccountCard>
  )
}

export default ResetPasswordPage
