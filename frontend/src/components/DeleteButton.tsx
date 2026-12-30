import React, { useState } from 'react'
import { IonAlert, IonButton } from '@ionic/react'
import { getErrorMessage } from '@/utils/errors'

interface DeleteButtonProps {
  /** 후기, 문의처럼 지울 것의 이름 */
  name: string
  message: string
  onDelete: () => Promise<void>
}

/** 한 번 더 물어본 뒤에 지우는 버튼 */
const DeleteButton: React.FC<DeleteButtonProps> = ({ name, message, onDelete }) => {
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const remove = async () => {
    setBusy(true)
    setError('')
    try {
      await onDelete()
    } catch (err) {
      setError(getErrorMessage(err))
      setBusy(false)
    }
  }

  return (
    <>
      {error && <span role="alert" className="review__problem">{error}</span>}
      <IonButton size="small" fill="clear" color="danger" disabled={busy} onClick={() => setAsking(true)}>지우기</IonButton>
      {/* IonAlert는 한 번 띄운 뒤에는 바뀐 문구를 반영하지 않으므로, 문구마다 새로 만듦 */}
      <IonAlert
        key={message}
        isOpen={asking}
        header={`${name} 지우기`}
        message={message}
        buttons={[{ text: '아니요', role: 'cancel' }, { text: '지우기', role: 'destructive' }]}
        onDidDismiss={({ detail }) => {
          setAsking(false)
          if (detail.role === 'destructive') remove()
        }}
      />
    </>
  )
}

export default DeleteButton
