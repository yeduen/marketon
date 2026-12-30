import React, { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { IonButton, IonSpinner } from '@ionic/react'
import { productsApi, type Product } from '@/api/products'
import { shopApi, type Shop } from '@/api/shop'
import DetailEditor, { appendDetail, toBlocks } from '@/components/DetailEditor'
import ImageUpload, { type ImageFile } from '@/components/ImageUpload'
import ProductImage from '@/components/ProductImage'
import SellerLayout from '@/components/SellerLayout'
import ShopForm from '@/components/ShopForm'
import { useAuth } from '@/contexts/AuthContext'
import { useCategories } from '@/contexts/CategoriesContext'
import { getErrorMessage } from '@/utils/errors'
import './ProductFormPage.css'

const ProductForm: React.FC<{ product?: Product }> = ({ product }) => {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { categories } = useCategories()

  const [form, setForm] = useState({
    category: product?.category ?? searchParams.get('category') ?? '',
    name: product?.name ?? '',
    price: product ? String(Number(product.price)) : '',
    stock: product ? String(product.stock) : '',
    description: product?.description ?? '',
  })
  const [isActive, setIsActive] = useState(product?.is_active ?? true)
  const [images, setImages] = useState<ImageFile[]>([])
  const [detail, setDetail] = useState(() => toBlocks(product?.detail))
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  // 관리자가 없앤 카테고리의 상품이면 지금 값도 고를 수 있게 남겨 둠
  const names = categories.map(category => category.name)
  if (product && !names.includes(product.category)) names.push(product.category)

  const handleChange = (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = event.target
    setForm(prev => ({ ...prev, [name]: value }))
    setError('')
  }

  const validate = (): string => {
    if (!names.includes(form.category)) return '카테고리를 선택해주세요.'
    if (!form.name.trim()) return '상품명을 입력해주세요.'
    if (!/^\d+$/.test(form.price) || Number(form.price) <= 0) return '가격을 1원 이상의 숫자로 입력해주세요.'
    if (!/^\d+$/.test(form.stock)) return '재고를 0 이상의 숫자로 입력해주세요.'
    return ''
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (saving) return
    const problem = validate()
    setError(problem)
    if (problem) return

    const data = new FormData()
    Object.entries(form).forEach(([key, value]) => data.append(key, value))
    data.append('is_active', String(isActive))
    appendDetail(data, detail)
    // DRF 중첩 목록 형식(images[0]image). 수정할 때 사진을 보내지 않으면 기존 사진이 그대로 남음
    images.forEach((image, index) => {
      data.append(`images[${index}]image`, image.file)
      data.append(`images[${index}]alt_text`, image.altText)
      data.append(`images[${index}]order`, String(index))
      data.append(`images[${index}]is_main`, String(image.isMain))
    })

    setSaving(true)
    try {
      const saved = product
        ? await productsApi.updateWithImages(product.id, data)
        : await productsApi.createWithImages(data)
      navigate(`/products/${saved.id}`, { replace: true })
    } catch (err) {
      setError(getErrorMessage(err))
      setSaving(false)
    }
  }

  return (
    <form className="product-form" onSubmit={handleSubmit} noValidate>
      <h1>{product ? '상품 수정' : '상품 등록'}</h1>

      <label>
        카테고리
        <select name="category" value={form.category} onChange={handleChange}>
          <option value="">선택해주세요</option>
          {names.map(name => <option key={name} value={name}>{name}</option>)}
        </select>
      </label>
      <label>
        상품명
        <input name="name" value={form.name} onChange={handleChange} maxLength={200} placeholder="예: 유기농 감자 3kg" />
      </label>
      <div className="product-form__row">
        <label>
          가격(원)
          <input name="price" inputMode="numeric" value={form.price} onChange={handleChange} maxLength={8} placeholder="예: 12000" />
        </label>
        <label>
          재고(개)
          <input name="stock" inputMode="numeric" value={form.stock} onChange={handleChange} maxLength={8} placeholder="예: 50" />
        </label>
      </div>
      <label>
        짧은 설명
        <textarea name="description" rows={3} value={form.description} onChange={handleChange} placeholder="사진 옆에 보이는 설명입니다. 산지, 용량, 보관 방법 등을 적어주세요" />
      </label>
      <label className="product-form__check">
        <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
        판매 중으로 공개 (끄면 다른 사람에게 보이지 않습니다)
      </label>

      {product && (product.images?.length || product.image_url) ? (
        <div className="product-form__current">
          <div><ProductImage product={product} /></div>
          <p>지금 사진입니다. 아래에서 새 사진을 고르면 <strong>기존 사진이 모두 바뀝니다.</strong></p>
        </div>
      ) : null}
      <ImageUpload images={images} onImagesChange={setImages} disabled={saving} />
      <DetailEditor blocks={detail} onChange={setDetail} disabled={saving} />

      {error && <p role="alert" className="product-form__error">{error}</p>}

      <div className="product-form__buttons">
        <IonButton type="button" fill="outline" disabled={saving} onClick={() => navigate(-1)}>취소</IonButton>
        <IonButton type="submit" disabled={saving}>{saving ? '저장 중...' : product ? '수정하기' : '등록하기'}</IonButton>
      </div>
    </form>
  )
}

/** 새 상품 등록. 누가 파는지 보여줄 수 있도록 상점 이름부터 정하게 함 (관리자는 '마켓온'으로 보임) */
const NewProduct: React.FC = () => {
  const { state } = useAuth()
  const [shop, setShop] = useState<Shop | null>(null)
  const [failed, setFailed] = useState(false)

  const load = () => {
    setFailed(false)
    shopApi.get().then(setShop).catch(() => setFailed(true))
  }
  useEffect(load, [])

  if (state.user?.is_staff || shop?.shop_name) return <ProductForm />
  if (failed) {
    return (
      <div className="product-form__status">
        <p>상점 정보를 불러오지 못했습니다.</p>
        <IonButton onClick={load}>다시 시도</IonButton>
      </div>
    )
  }
  if (!shop) return <div className="product-form__status"><IonSpinner name="crescent" /></div>
  return (
    <>
      <h1>상점 이름을 먼저 정해주세요</h1>
      <p>구매자가 누가 파는 상품인지 알 수 있어야 상품을 등록할 수 있습니다. 저장하면 바로 상품 등록으로 넘어갑니다.</p>
      <ShopForm shop={shop} onSaved={setShop} />
    </>
  )
}

// 상품 등록(/seller/products/new?category=)과 수정(/products/:id/edit)이 함께 쓰는 화면
const ProductFormPage: React.FC = () => {
  const { id } = useParams()
  const [product, setProduct] = useState<Product>()
  const [error, setError] = useState('')

  useEffect(() => {
    if (!id) return
    let cancelled = false
    setProduct(undefined)
    setError('')
    productsApi.detail(Number(id))
      .then((data) => {
        if (cancelled) return
        if (data.can_edit) setProduct(data)
        else setError('상품을 등록한 사람과 관리자만 수정할 수 있습니다.')
      })
      .catch(() => {
        if (!cancelled) setError('상품을 불러오지 못했습니다.')
      })
    return () => { cancelled = true }
  }, [id])

  return (
    <SellerLayout>
      {!id && <NewProduct />}
      {id && product && <ProductForm key={product.id} product={product} />}
      {id && !product && (
        <div className="product-form__status">
          {error ? <><p>{error}</p><Link to="/products">전체상품 보기</Link></> : <IonSpinner name="crescent" />}
        </div>
      )}
    </SellerLayout>
  )
}

export default ProductFormPage
