import React, { useEffect, useState } from 'react'
import { IonButton, IonInput, IonItem, IonLabel, IonText } from '@ionic/react'
import { authApi } from '@/api/auth'
import { getErrorMessage } from '@/utils/errors'

interface PhoneVerifyFieldProps {
  /** 인증되면 증표를, 번호를 바꾸면 빈 문자열을 알려줌 */
  onChange: (phoneToken: string) => void
  verified: boolean
  error?: string
  disabled?: boolean
}

const RESEND_SECONDS = 60

/** 휴대폰번호를 문자 인증번호로 확인하는 입력란 */
const PhoneVerifyField: React.FC<PhoneVerifyFieldProps> = ({ onChange, verified, error, disabled }) => {
  const [phone, setPhone] = useState('')
  const [code, setCode] = useState('')
  const [sent, setSent] = useState(false)
  const [devCode, setDevCode] = useState('')
  const [wait, setWait] = useState(0)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')

  useEffect(() => {
    if (wait <= 0) return
    const timer = setTimeout(() => setWait(wait - 1), 1000)
    return () => clearTimeout(timer)
  }, [wait])

  const changePhone = (value: string) => {
    if (value === phone) return
    setPhone(value)
    setSent(false)
    setCode('')
    setDevCode('')
    setWait(0)
    setProblem('')
    onChange('')
  }

  const run = async (action: () => Promise<void>) => {
    if (busy) return
    setBusy(true)
    setProblem('')
    try {
      await action()
    } catch (err) {
      setProblem(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const send = () => run(async () => {
    onChange('')
    const result = await authApi.sendPhoneCode(phone)
    setSent(true)
    setCode('')
    setDevCode(result.dev_code || '')
    setWait(RESEND_SECONDS)
  })

  const verify = () => run(async () => {
    const { phone_token } = await authApi.verifyPhoneCode(phone, code.trim())
    onChange(phone_token)
  })

  // 가입 버튼이 눌리지 않고 지금 칸의 버튼이 눌리게 함
  const onEnter = (action: () => void) => (event: React.KeyboardEvent) => {
    if (event.key !== 'Enter' || event.nativeEvent.isComposing) return
    event.preventDefault()
    action()
  }

  const message = problem || error

  return (
    <>
      <IonItem>
        <IonLabel position="stacked">휴대폰번호</IonLabel>
        <IonInput
          type="tel"
          aria-label="휴대폰번호"
          autocomplete="tel-national"
          value={phone}
          onIonInput={e => changePhone(e.detail.value || '')}
          onKeyDown={onEnter(send)}
          placeholder="예: 010-1234-5678"
          disabled={disabled || busy}
        />
        <IonButton slot="end" fill="outline" disabled={disabled || busy || wait > 0 || verified} onClick={send}>
          {wait > 0 && !verified ? `${wait}초 뒤 재전송` : sent ? '다시 받기' : '인증번호 받기'}
        </IonButton>
      </IonItem>

      {sent && !verified && (
        <>
          <IonItem>
            <IonLabel position="stacked">인증번호</IonLabel>
            <IonInput
              type="text"
              inputmode="numeric"
              aria-label="인증번호"
              autocomplete="one-time-code"
              maxlength={6}
              value={code}
              onIonInput={e => { setCode(e.detail.value || ''); setProblem('') }}
              onKeyDown={onEnter(verify)}
              placeholder="문자로 받은 숫자 6자리"
              disabled={disabled || busy}
            />
            <IonButton slot="end" disabled={disabled || busy || code.trim().length !== 6} onClick={verify}>확인</IonButton>
          </IonItem>
          <IonText color="medium" className="ion-padding-start">
            <small role="status">
              {devCode ? `개발용: 문자는 보내지 않았습니다. 인증번호는 ${devCode}입니다.` : '문자로 보낸 인증번호를 3분 안에 입력해주세요.'}
            </small>
          </IonText>
        </>
      )}

      {verified && (
        <IonText color="success" className="ion-padding-start">
          <small role="status">✓ 휴대폰 인증을 마쳤습니다.</small>
        </IonText>
      )}
      {message && !verified && (
        <IonText color="danger" className="ion-padding-start">
          <small role="alert" style={{ display: 'block' }}>{message}</small>
        </IonText>
      )}
    </>
  )
}

export default PhoneVerifyField
