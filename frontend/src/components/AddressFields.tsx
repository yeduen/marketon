import React, { useRef, useState } from 'react'
import { IonButton, IonInput, IonItem, IonLabel } from '@ionic/react'
import FieldError from '@/components/FieldError'
import { showPostcodeSearch } from '@/utils/postcode'
import './AddressFields.css'

export interface Address {
  postal_code: string
  address: string
  address_detail: string
}

interface AddressFieldsProps {
  value: Address
  onChange: (values: Partial<Address>) => void
  errors: Partial<Record<keyof Address, string>>
  disabled?: boolean
}

/** 주소 찾기로 채우는 주소 입력란. 회원가입과 주문하기가 함께 씀 */
const AddressFields: React.FC<AddressFieldsProps> = ({ value, onChange, errors, disabled }) => {
  const searchRef = useRef<HTMLDivElement>(null)
  const [searching, setSearching] = useState(false)
  // 주소 검색을 불러오지 못하면 직접 입력할 수 있게 함
  const [typeAddress, setTypeAddress] = useState(false)
  const [searchError, setSearchError] = useState('')

  const findAddress = async () => {
    if (searching) {
      setSearching(false)
      return
    }
    setSearching(true)
    setSearchError('')
    try {
      await showPostcodeSearch(searchRef.current!, ({ postalCode, address }) => {
        onChange({ postal_code: postalCode, address })
        setSearching(false)
      })
      searchRef.current?.scrollIntoView({ block: 'nearest' })
    } catch {
      setSearching(false)
      setTypeAddress(true)
      setSearchError('주소 검색을 불러오지 못했습니다. 직접 입력해주세요.')
    }
  }

  const change = (values: Partial<Address>) => {
    setSearchError('')
    onChange(values)
  }

  return (
    <>
      <IonItem>
        <IonLabel position="stacked">우편번호</IonLabel>
        <IonInput
          type="text"
          inputmode="numeric"
          aria-label="우편번호"
          autocomplete="postal-code"
          maxlength={5}
          readonly={!typeAddress}
          value={value.postal_code}
          onIonInput={e => change({ postal_code: e.detail.value || '' })}
          placeholder={typeAddress ? '숫자 5자리' : '주소 찾기를 눌러주세요'}
          disabled={disabled}
        />
        <IonButton slot="end" fill="outline" disabled={disabled} onClick={findAddress}>
          {searching ? '검색 닫기' : '주소 찾기'}
        </IonButton>
      </IonItem>
      <FieldError message={errors.postal_code} />
      <div ref={searchRef} className="address-search" hidden={!searching} />
      <IonItem>
        <IonLabel position="stacked">주소</IonLabel>
        <IonInput
          type="text"
          aria-label="주소"
          autocomplete="address-line1"
          maxlength={200}
          readonly={!typeAddress}
          value={value.address}
          onIonInput={e => change({ address: e.detail.value || '' })}
          disabled={disabled}
        />
      </IonItem>
      <FieldError message={searchError || errors.address} />
      <IonItem>
        <IonLabel position="stacked">상세주소</IonLabel>
        <IonInput
          type="text"
          aria-label="상세주소"
          autocomplete="address-line2"
          maxlength={100}
          value={value.address_detail}
          onIonInput={e => change({ address_detail: e.detail.value || '' })}
          placeholder="동, 호수 등 (없으면 비워두세요)"
          disabled={disabled}
        />
      </IonItem>
      <FieldError message={errors.address_detail} />
    </>
  )
}

export default AddressFields
