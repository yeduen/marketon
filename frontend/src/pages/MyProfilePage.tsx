import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { IonButton, IonInput, IonItem, IonLabel, IonSpinner } from '@ionic/react'
import { authApi, type PasswordChange, type Profile } from '@/api/auth'
import AddressFields from '@/components/AddressFields'
import { ConsentCheck } from '@/components/ConsentFields'
import FieldError from '@/components/FieldError'
import MyLayout from '@/components/MyLayout'
import { useAuth } from '@/contexts/AuthContext'
import { getErrorMessage } from '@/utils/errors'
import { formatPhone } from '@/utils/format'
import { isAdmin } from '@/utils/roles'
import './my.css'

type FormName = 'info' | 'password' | 'marketing'

const formatDate = (value: string) => new Date(value).toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' })

const emptyPassword: PasswordChange = { current_password: '', password: '', password_confirm: '' }
const passwordFields: { name: keyof PasswordChange; label: string; autocomplete: 'current-password' | 'new-password' }[] = [
  { name: 'current_password', label: '지금 비밀번호', autocomplete: 'current-password' },
  { name: 'password', label: '새 비밀번호 (8자 이상)', autocomplete: 'new-password' },
  { name: 'password_confirm', label: '새 비밀번호 한 번 더', autocomplete: 'new-password' },
]

/** 이름, 배송지, 비밀번호를 바꾸는 화면 */
const MyProfilePage: React.FC = () => {
  const { state, updateUser } = useAuth()
  const [profile, setProfile] = useState<Profile | null>(null)
  const [failed, setFailed] = useState(false)
  const [password, setPassword] = useState(emptyPassword)
  const [busy, setBusy] = useState(false)
  // 어느 칸의 결과인지 구분해서 그 버튼 옆에 보여줌
  const [result, setResult] = useState<{ form: FormName; error?: string } | null>(null)

  const load = () => {
    setFailed(false)
    authApi.getProfile().then(setProfile).catch(() => setFailed(true))
  }
  useEffect(load, [])

  const change = (values: Partial<Profile>) => {
    setResult(null)
    setProfile(prev => prev && { ...prev, ...values })
  }

  const submit = async (form: FormName, action: () => Promise<void>) => {
    if (busy) return
    setBusy(true)
    setResult(null)
    try {
      await action()
      setResult({ form })
    } catch (err) {
      setResult({ form, error: getErrorMessage(err) })
    } finally {
      setBusy(false)
    }
  }

  const saveInfo = (event: React.FormEvent) => {
    event.preventDefault()
    if (!profile) return
    const { first_name, postal_code, address, address_detail } = profile
    if (!/^\d{5}$/.test(postal_code) || !address.trim()) {
      setResult({ form: 'info', error: '주소 찾기로 주소를 입력해주세요.' })
      return
    }
    submit('info', async () => {
      const saved = await authApi.updateProfile({ first_name, postal_code, address, address_detail })
      setProfile(saved)
      updateUser(saved)
    })
  }

  const savePassword = (event: React.FormEvent) => {
    event.preventDefault()
    if (!password.current_password || !password.password) {
      setResult({ form: 'password', error: '지금 비밀번호와 새 비밀번호를 모두 입력해주세요.' })
      return
    }
    submit('password', async () => {
      await authApi.changePassword(password)
      setPassword(emptyPassword)
    })
  }

  const saveMarketing = (agreed: boolean) => submit('marketing', async () => {
    const marketing = await authApi.setMarketing(agreed)
    setProfile(prev => prev && { ...prev, marketing })
  })

  const { agreed, changed_at } = profile?.marketing ?? { agreed: false, changed_at: null }
  const message = (form: FormName, done: string) => result?.form === form && (
    result.error ? <FieldError message={result.error} /> : <p className="my-done" role="status">{done}</p>
  )

  return (
    <MyLayout>
      <h1>내 정보</h1>
      {failed && (
        <>
          <p>내 정보를 불러오지 못했습니다.</p>
          <IonButton onClick={load}>다시 시도</IonButton>
        </>
      )}
      {!failed && !profile && <IonSpinner name="crescent" />}
      {!failed && profile && (
        <div className="my-profile">
          <dl>
            <div><dt>아이디</dt><dd>{profile.username}</dd></div>
            <div><dt>이메일</dt><dd>{profile.email}</dd></div>
            <div><dt>휴대폰</dt><dd>{formatPhone(profile.phone_number) || '등록되지 않음'}</dd></div>
          </dl>

          <form onSubmit={saveInfo} noValidate>
            <h2>이름과 배송지</h2>
            <p>주문할 때 받는 사람 칸에 미리 채워집니다. 이미 한 주문은 바뀌지 않습니다.</p>
            <IonItem>
              <IonLabel position="stacked">이름</IonLabel>
              <IonInput
                type="text"
                aria-label="이름"
                autocomplete="name"
                maxlength={50}
                value={profile.first_name}
                onIonInput={e => change({ first_name: e.detail.value || '' })}
                disabled={busy}
              />
            </IonItem>
            <AddressFields value={profile} onChange={change} errors={{}} disabled={busy} />
            {message('info', '저장했습니다.')}
            <div className="my-profile__buttons"><IonButton type="submit" disabled={busy}>저장</IonButton></div>
          </form>

          {profile.has_password ? (
            <form onSubmit={savePassword} noValidate>
              <h2>비밀번호</h2>
              {passwordFields.map(({ name, label, autocomplete }) => (
                <IonItem key={name}>
                  <IonLabel position="stacked">{label}</IonLabel>
                  <IonInput
                    type="password"
                    aria-label={label}
                    autocomplete={autocomplete}
                    maxlength={128}
                    value={password[name]}
                    onIonInput={(e) => {
                      const value = e.detail.value || ''
                      setResult(null)
                      setPassword(prev => ({ ...prev, [name]: value }))
                    }}
                    disabled={busy}
                  />
                </IonItem>
              ))}
              {message('password', '비밀번호를 바꿨습니다.')}
              <div className="my-profile__buttons"><IonButton type="submit" disabled={busy}>비밀번호 바꾸기</IonButton></div>
            </form>
          ) : (
            <section>
              <h2>비밀번호</h2>
              <p>구글이나 카카오로 로그인하는 계정이라 마켓온 비밀번호가 없습니다.</p>
            </section>
          )}

          <section>
            <h2>광고 수신</h2>
            <ConsentCheck label="할인, 이벤트, 새 상품 소식 받기" checked={agreed} onChange={saveMarketing} disabled={busy} />
            {changed_at && <p>마켓온 광고 수신: {formatDate(changed_at)}에 {agreed ? '동의함' : '동의를 거둠'}</p>}
            {message('marketing', '저장했습니다.')}
          </section>

          {!isAdmin(state.user) && (
            <section>
              <h2>회원 탈퇴</h2>
              <p>무엇이 지워지고 무엇이 남는지 먼저 보여드립니다. <Link to="/my/withdraw">회원 탈퇴하기</Link></p>
            </section>
          )}
        </div>
      )}
    </MyLayout>
  )
}

export default MyProfilePage
