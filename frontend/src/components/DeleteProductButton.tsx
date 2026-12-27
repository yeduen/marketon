import React, { useState } from 'react'
import { IonAlert, IonButton } from '@ionic/react'
import { productsApi, type Product } from '@/api/products'
import { getErrorMessage } from '@/utils/errors'

interface DeleteProductButtonProps {
  product: Product
  onDeleted: () => void
}

/** 한 번 더 물어본 뒤 상품을 삭제하는 버튼 */
const DeleteProductButton: React.FC<DeleteProductButtonProps> = ({ product, onDeleted }) => {
  const [asking, setAsking] = useState(false)
  const [error, setError] = useState('')

  const handleDelete = async () => {
    try {
      await productsApi.delete(product.id)
      onDeleted()
    } catch (err) {
      setError(getErrorMessage(err))
    }
  }

  return (
    <>
      <IonButton size="small" fill="clear" color="danger" onClick={() => setAsking(true)}>삭제</IonButton>
      <IonAlert
        isOpen={asking}
        header="상품 삭제"
        message={`'${product.name}' 상품을 삭제할까요? 되돌릴 수 없습니다.`}
        buttons={[
          { text: '취소', role: 'cancel' },
          { text: '삭제', role: 'destructive', handler: () => { handleDelete() } },
        ]}
        onDidDismiss={() => setAsking(false)}
      />
      <IonAlert
        isOpen={!!error}
        header="삭제하지 못했습니다"
        message={error}
        buttons={['확인']}
        onDidDismiss={() => setError('')}
      />
    </>
  )
}

export default DeleteProductButton
