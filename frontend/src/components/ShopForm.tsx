import React, { useState } from 'react'
import { IonButton } from '@ionic/react'
import { shopApi, type Shop } from '@/api/shop'
import { getErrorMessage } from '@/utils/errors'
import SellerPhoto from '@/components/SellerPhoto'
import '@/pages/ProductFormPage.css'

interface ShopFormProps {
  shop: Shop
  onSaved: (shop: Shop) => void
}

/** 구매자에게 보여줄 상점 이름, 지역, 소개, 사진을 정하는 입력란 */
const ShopForm: React.FC<ShopFormProps> = ({ shop, onSaved }) => {
  const [form, setForm] = useState({
    shop_name: shop.shop_name ?? '', shop_region: shop.shop_region, shop_intro: shop.shop_intro,
  })
  // undefined면 그대로 두고, null이면 지움
  const [photo, setPhoto] = useState<{ file: File; url: string } | null>()
  const [result, setResult] = useState<{ error?: string } | null>(null)
  const [saving, setSaving] = useState(false)
  const photoUrl = photo === undefined ? shop.shop_photo : photo && photo.url

  const change = (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = event.target
    setForm(prev => ({ ...prev, [name]: value }))
    setResult(null)
  }

  const choosePhoto = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (!file.type.startsWith('image/') || file.size > 5 * 1024 * 1024) {
      setResult({ error: '5MB 이하의 사진을 골라주세요.' })
      return
    }
    setResult(null)
    setPhoto({ file, url: URL.createObjectURL(file) })
  }

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (saving) return
    if (!form.shop_name.trim()) {
      setResult({ error: '상점 이름을 입력해주세요.' })
      return
    }
    const data = new FormData()
    Object.entries(form).forEach(([name, value]) => data.append(name, value))
    if (photo !== undefined) data.append('shop_photo', photo ? photo.file : '')
    setSaving(true)
    setResult(null)
    try {
      const saved = await shopApi.update(data)
      setForm({ shop_name: saved.shop_name ?? '', shop_region: saved.shop_region, shop_intro: saved.shop_intro })
      setPhoto(undefined)
      setResult({})
      onSaved(saved)
    } catch (err) {
      setResult({ error: getErrorMessage(err) })
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="product-form shop-form" onSubmit={submit} noValidate>
      <label>
        상점 이름
        <input name="shop_name" value={form.shop_name} onChange={change} maxLength={30} placeholder="예: 해뜰 농장" disabled={saving} />
      </label>
      <label>
        지역
        <input name="shop_region" value={form.shop_region} onChange={change} maxLength={30} placeholder="예: 전남 나주시" disabled={saving} />
      </label>
      <label>
        소개
        <textarea name="shop_intro" rows={5} value={form.shop_intro} onChange={change} maxLength={500} placeholder="누가, 어디서, 어떻게 키우는지 적어주세요" disabled={saving} />
      </label>
      <div className="shop-form__photo">
        <SellerPhoto name={form.shop_name} photo={photoUrl} />
        <label className="shop-form__choose">
          {photoUrl ? '사진 바꾸기' : '사진 고르기'}
          <input type="file" accept="image/jpeg,image/png,image/gif,image/webp" onChange={choosePhoto} disabled={saving} />
        </label>
        {photoUrl && <IonButton type="button" fill="clear" color="danger" disabled={saving} onClick={() => { setPhoto(null); setResult(null) }}>사진 지우기</IonButton>}
      </div>
      <p>여기 적은 내용은 누구나 볼 수 있습니다. 아이디, 휴대폰번호, 주소는 보이지 않습니다.</p>
      {result && (result.error
        ? <p role="alert" className="product-form__error">{result.error}</p>
        : <p role="status" className="shop-form__done">저장했습니다.</p>)}
      <IonButton type="submit" disabled={saving}>{saving ? '저장 중...' : '저장'}</IonButton>
    </form>
  )
}

export default ShopForm
