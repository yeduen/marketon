import React, { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { IonButton, IonInput, IonItem, IonLabel, IonSpinner } from '@ionic/react'
import { authApi, type Withdrawal } from '@/api/auth'
import AccountCard from '@/components/AccountCard'
import { ConsentCheck } from '@/components/ConsentFields'
import FieldError from '@/components/FieldError'
import MyLayout from '@/components/MyLayout'
import { ProtectedRoute } from '@/components/ProtectedRoute'
import { useAuth } from '@/contexts/AuthContext'
import CompanyText from '@/legal/CompanyText'
import { getErrorMessage } from '@/utils/errors'
import './my.css'

const RESEND_SECONDS = 60

/** 탈퇴하면 지우는 것과 남기는 것을 보여주고, 본인인지 확인한 뒤 탈퇴함 */
const WithdrawForm: React.FC<{ onDone: () => void }> = ({ onDone }) => {
  const { state } = useAuth()
  const isSeller = !!state.user?.is_seller
  const [info, setInfo] = useState<Withdrawal | null>(null)
  const [loadError, setLoadError] = useState('')
  const [proof, setProof] = useState('')
  const [understood, setUnderstood] = useState(false)
  const [sent, setSent] = useState(false)
  const [devCode, setDevCode] = useState('')
  const [wait, setWait] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const load = () => {
    setLoadError('')
    authApi.getWithdrawal().then(setInfo).catch(err => setLoadError(getErrorMessage(err)))
  }
  useEffect(load, [])

  useEffect(() => {
    if (wait <= 0) return
    const timer = setTimeout(() => setWait(wait - 1), 1000)
    return () => clearTimeout(timer)
  }, [wait])

  const run = async (action: () => Promise<void>) => {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await action()
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const sendCode = () => run(async () => {
    const { dev_code } = await authApi.sendWithdrawalCode()
    setSent(true)
    setProof('')
    setDevCode(dev_code || '')
    setWait(RESEND_SECONDS)
  })

  const byPassword = info?.method === 'password'

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    if (!proof.trim()) {
      setError(byPassword ? '비밀번호를 입력해주세요.' : '문자로 받은 인증번호를 입력해주세요.')
      return
    }
    if (!understood) {
      setError('탈퇴하면 되돌릴 수 없다는 것을 확인하고 체크해주세요.')
      return
    }
    run(async () => {
      await authApi.withdraw(byPassword ? { password: proof } : { code: proof.trim() })
      onDone()
    })
  }

  return (
    <MyLayout>
      <h1>회원 탈퇴</h1>
      {loadError && (
        <>
          <p role="alert">{loadError}</p>
          <IonButton onClick={load}>다시 시도</IonButton>
        </>
      )}
      {!loadError && !info && <IonSpinner name="crescent" />}
      {!loadError && info && (
        <div className="my-profile">
          {info.blockers.length > 0 && (
            <section className="withdraw__blocked">
              <h2>아직 탈퇴할 수 없습니다</h2>
              <p>아래 거래가 끝난 뒤에 탈퇴할 수 있습니다.</p>
              <ul>
                {info.blockers.map(({ message, link }) => (
                  <li key={message + link}>{message} <Link to={link}>확인하기</Link></li>
                ))}
              </ul>
            </section>
          )}

          <div className="withdraw__split">
            <div>
              <h2>지우는 것</h2>
              <ul>
                <li>아이디, 비밀번호, 이름</li>
                <li>이메일, 휴대폰번호, 주소</li>
                <li>구글·카카오 로그인 연결</li>
                <li>장바구니, 찜한 상품, 알림</li>
                <li>내가 쓴 상품 후기와 사진, 상품 문의</li>
                {isSeller && <li>상점 이름, 지역, 소개, 사진</li>}
                {isSeller && <li>농부스토리에 쓴 글과 사진</li>}
                {isSeller && <li>정산 계좌</li>}
              </ul>
            </div>
            <div>
              <h2>법에 따라 남기는 것</h2>
              <ul>
                <li>주문과 결제 기록 (받는 분 이름, 연락처, 주소 포함)</li>
                <li>환불 신청과 사진</li>
                <li>1:1 문의와 답변</li>
                <li>약관에 동의한 기록</li>
                {isSeller && <li>정산받은 기록 (은행, 예금주, 계좌 끝 네 자리)</li>}
                {isSeller && <li>올린 상품 (더는 팔리지 않고 구매자에게 보이지 않음)</li>}
              </ul>
            </div>
          </div>

          <ul className="withdraw__notes">
            <li>모든 기기에서 바로 로그아웃되고, 탈퇴는 되돌릴 수 없습니다.</li>
            <li>
              받은 상품에 문제가 있으면 <Link to="/my/orders">주문 내역</Link>에서 환불부터 신청해주세요. 탈퇴한 뒤에는
              고객센터(<CompanyText field="phone" />)로 신청해야 합니다.
            </li>
            <li>같은 이메일과 휴대폰번호로 다시 가입할 수 있지만, 예전 주문은 볼 수 없습니다.</li>
          </ul>

          {info.blockers.length === 0 && (info.method === null ? (
            <p>
              본인인지 확인할 방법이 없어 여기서는 탈퇴할 수 없습니다. 고객센터(<CompanyText field="phone" />,{' '}
              <CompanyText field="email" />)로 요청해주세요.
            </p>
          ) : (
            <form onSubmit={submit} noValidate>
              <h2>본인 확인</h2>
              {!byPassword && (
                <>
                  <p>
                    구글이나 카카오로 로그인하는 계정이라 비밀번호가 없습니다. 가입할 때 인증한 휴대폰(<span
                    className="withdraw__phone">{info.phone}</span>)에서 인증번호를 받아주세요.
                  </p>
                  <IonButton fill="outline" disabled={busy || wait > 0} onClick={sendCode}>
                    {wait > 0 ? `${wait}초 뒤 다시 받기` : sent ? '다시 받기' : '인증번호 받기'}
                  </IonButton>
                  {sent && (
                    <p role="status">
                      {devCode
                        ? `개발용: 문자는 보내지 않았습니다. 인증번호는 ${devCode}입니다.`
                        : '문자로 보낸 인증번호를 3분 안에 입력해주세요.'}
                    </p>
                  )}
                </>
              )}
              {(byPassword || sent) && (
                <IonItem>
                  <IonLabel position="stacked">{byPassword ? '비밀번호' : '인증번호'}</IonLabel>
                  <IonInput
                    key={info.method}
                    type={byPassword ? 'password' : 'text'}
                    inputmode={byPassword ? undefined : 'numeric'}
                    aria-label={byPassword ? '비밀번호' : '인증번호'}
                    autocomplete={byPassword ? 'current-password' : 'one-time-code'}
                    maxlength={byPassword ? 128 : 6}
                    value={proof}
                    onIonInput={(e) => { setProof(e.detail.value || ''); setError('') }}
                    disabled={busy}
                  />
                </IonItem>
              )}
              <ConsentCheck
                label="탈퇴하면 되돌릴 수 없다는 것을 확인했습니다"
                required
                checked={understood}
                onChange={(checked) => { setUnderstood(checked); setError('') }}
                disabled={busy}
              />
              <FieldError message={error} />
              <div className="my-profile__buttons">
                <IonButton type="submit" color="danger" disabled={busy || (!byPassword && !sent)}>
                  {busy ? '처리하는 중...' : '탈퇴하기'}
                </IonButton>
              </div>
            </form>
          ))}
        </div>
      )}
    </MyLayout>
  )
}

/** 탈퇴하면 로그인이 끊기므로, 로그인 화면으로 넘어가지 않고 끝났다는 안내를 보여줌 */
const MyWithdrawPage: React.FC = () => {
  const { logout } = useAuth()
  const [done, setDone] = useState(false)
  const Form = useCallback(() => (
    <WithdrawForm onDone={() => { setDone(true); logout() }} />
  ), [])

  if (!done) return <ProtectedRoute component={Form} />
  return (
    <AccountCard title="회원 탈퇴" heading="탈퇴했습니다">
      <div role="status">
        <p>개인정보를 지웠고 모든 기기에서 로그아웃했습니다. 그동안 마켓온을 이용해주셔서 고맙습니다.</p>
      </div>
      <p className="ion-text-center"><Link to="/">홈으로 가기</Link></p>
    </AccountCard>
  )
}

export default MyWithdrawPage
