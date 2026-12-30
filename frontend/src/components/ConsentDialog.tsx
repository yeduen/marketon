import React, { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { IonButton, IonModal, IonText } from '@ionic/react'
import { authApi } from '@/api/auth'
import ConsentFields, { emptyConsents, validateConsents } from '@/components/ConsentFields'
import { useAuth } from '@/contexts/AuthContext'
import { getErrorMessage } from '@/utils/errors'
import { isAdmin } from '@/utils/roles'
import '@/theme/dialog.css'

/** 동의받기 전에 가입했거나 약관이 바뀐 회원에게 한 번 띄우는 창. 동의하거나 로그아웃해야 닫힘 */
const ConsentDialog: React.FC = () => {
  const { state, updateUser, logout } = useAuth()
  const { pathname } = useLocation()
  const [form, setForm] = useState(emptyConsents)
  const [errors, setErrors] = useState<ReturnType<typeof validateConsents>>({})
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  // 약관을 읽으러 연 탭과, 동의하지 않는 회원이 가는 탈퇴 화면은 가리지 않음
  const isHidden = ['/terms', '/privacy', '/my/withdraw'].includes(pathname)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (busy) return
    const problems = validateConsents(form)
    setErrors(problems)
    setError('')
    if (Object.keys(problems).length > 0) return
    setBusy(true)
    try {
      updateUser(await authApi.agree(form))
      setForm(emptyConsents)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <IonModal
      className="dialog-modal"
      isOpen={!!state.user?.needs_consent && !isHidden}
      backdropDismiss={false}
      keyboardClose={false}
      aria-label="약관 동의"
      // 뒤로 가기나 Esc로 닫히지 않게 함
      canDismiss={async (_, role) => role !== 'backdrop' && role !== 'gesture'}
    >
      <form className="dialog-modal__body" onSubmit={submit} noValidate>
        <h2>약관에 동의해주세요</h2>
        <p>마켓온의 이용약관과 개인정보처리방침이 새로 생기거나 바뀌었습니다. 계속 이용하려면 한 번만 동의해주세요.</p>
        <ConsentFields
          value={form}
          onChange={(values) => {
            setForm(prev => ({ ...prev, ...values }))
            setErrors({})
            setError('')
          }}
          errors={errors}
          disabled={busy}
        />
        {error && <IonText color="danger"><p role="alert">{error}</p></IonText>}
        <IonButton expand="block" type="submit" className="ion-margin-top" disabled={busy}>
          {busy ? '저장하는 중...' : '동의하고 계속하기'}
        </IonButton>
        <IonButton expand="block" fill="clear" disabled={busy} onClick={logout}>동의하지 않고 로그아웃</IonButton>
        {!isAdmin(state.user) && <p className="ion-text-center"><Link to="/my/withdraw">동의하지 않고 회원 탈퇴</Link></p>}
      </form>
    </IonModal>
  )
}

export default ConsentDialog
