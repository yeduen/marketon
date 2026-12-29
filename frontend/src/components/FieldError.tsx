import React from 'react'
import { IonText } from '@ionic/react'

/** 입력란 바로 아래에 보여주는 오류 */
const FieldError: React.FC<{ message?: string }> = ({ message }) => (message ? (
  <IonText color="danger" className="ion-padding-start">
    <small role="alert">{message}</small>
  </IonText>
) : null)

export default FieldError
