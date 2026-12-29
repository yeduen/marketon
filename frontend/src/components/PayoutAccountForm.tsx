import React, { useState } from 'react'
import { IonButton } from '@ionic/react'
import { settlementsApi, type PayoutAccount } from '@/api/settlements'
import FieldError from '@/components/FieldError'
import { getErrorMessage } from '@/utils/errors'

const banks = [
  '농협은행', '지역농협·축협', '국민은행', '신한은행', '우리은행', '하나은행', '기업은행', '카카오뱅크', '토스뱅크', '케이뱅크',
  '우체국', '새마을금고', '신협', '수협은행', '산림조합', 'SC제일은행', 'iM뱅크', '부산은행', '경남은행', '광주은행', '전북은행', '제주은행',
]

interface PayoutAccountFormProps {
  account: PayoutAccount | null
  onSave: (account: PayoutAccount) => void
}

/** 정산금을 받을 계좌. 저장한 번호는 다시 보여주지 않으므로 바꿀 때는 처음부터 입력함 */
const PayoutAccountForm: React.FC<PayoutAccountFormProps> = ({ account, onSave }) => {
  const [editing, setEditing] = useState(false)
  const [form, setForm] = useState({ bank: '', holder: '', number: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const open = () => {
    setForm({ bank: account?.bank || '', holder: account?.holder || '', number: '' })
    setError('')
    setEditing(true)
  }

  const change = (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setForm(prev => ({ ...prev, [event.target.name]: event.target.value }))
    setError('')
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (busy) return
    if (!form.bank || !form.holder.trim() || !form.number.trim()) {
      setError('은행, 예금주, 계좌번호를 모두 입력해주세요.')
      return
    }
    setBusy(true)
    try {
      onSave(await settlementsApi.saveAccount(form))
      setEditing(false)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  if (!editing) {
    return (
      <div className="settlement__account">
        <span>{account ? `${account.bank} ${account.number} ${account.holder}` : '계좌를 등록해야 정산금을 받을 수 있습니다.'}</span>
        <IonButton size="small" fill={account ? 'outline' : 'solid'} onClick={open}>{account ? '계좌 바꾸기' : '계좌 등록'}</IonButton>
      </div>
    )
  }

  return (
    <form className="settlement__form" onSubmit={handleSubmit} noValidate>
      <label>
        은행
        <select name="bank" value={form.bank} onChange={change} disabled={busy}>
          <option value="">골라주세요</option>
          {banks.map(bank => <option key={bank}>{bank}</option>)}
        </select>
      </label>
      <label>
        예금주
        <input name="holder" value={form.holder} onChange={change} maxLength={50} autoComplete="off" disabled={busy} />
      </label>
      <label>
        계좌번호
        <input name="number" value={form.number} onChange={change} maxLength={30} inputMode="numeric" autoComplete="off" disabled={busy} />
      </label>
      <FieldError message={error} />
      <div className="settlement__buttons">
        <IonButton size="small" fill="clear" color="medium" disabled={busy} onClick={() => setEditing(false)}>취소</IonButton>
        <IonButton size="small" type="submit" disabled={busy}>{busy ? '저장하는 중...' : '저장'}</IonButton>
      </div>
    </form>
  )
}

export default PayoutAccountForm
