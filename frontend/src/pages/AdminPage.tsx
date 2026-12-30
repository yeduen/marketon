import React, { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { IonAlert, IonButton, IonIcon, IonModal, IonPage, IonSpinner } from '@ionic/react'
import { add, close } from 'ionicons/icons'
import { categoriesApi, type Category, type CategoryInput } from '@/api/categories'
import SellerManager from '@/components/SellerManager'
import PageContent from '@/components/PageContent'
import WebNavigation from '@/components/WebNavigation'
import { useAuth } from '@/contexts/AuthContext'
import { useCategories } from '@/contexts/CategoriesContext'
import { categoryStyle } from '@/utils/color'
import { getErrorMessage } from '@/utils/errors'
import '@/theme/dialog.css'
import './AdminPage.css'

const emptyForm = { name: '', description: '', emoji: '', color: '#27804A', order: '' }

const AdminPage: React.FC = () => {
  const { state } = useAuth()
  const navigate = useNavigate()
  const { categories, status, reload } = useCategories()

  // editing: null이면 창이 닫힘, 'new'면 추가, 그 외에는 수정할 카테고리
  const [editing, setEditing] = useState<Category | 'new' | null>(null)
  const [form, setForm] = useState(emptyForm)
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState<Category | null>(null)
  const [message, setMessage] = useState('')

  // 로그인 전에 받아 둔 목록에는 상품 수가 없으므로 다시 불러옴
  useEffect(() => {
    reload()
  }, [reload])

  const openForm = (target: Category | 'new') => {
    setForm(target === 'new' ? emptyForm : {
      name: target.name,
      description: target.description,
      emoji: target.emoji,
      color: target.color,
      order: String(target.order),
    })
    setFormError('')
    setEditing(target)
  }

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = event.target
    setForm(prev => ({ ...prev, [name]: value }))
    setFormError('')
  }

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!editing || saving) return
    if (!form.name.trim()) {
      setFormError('카테고리 이름을 입력해주세요.')
      return
    }

    const { order, ...rest } = form
    const data: CategoryInput = order === '' ? rest : { ...rest, order: Number(order) }

    setSaving(true)
    try {
      if (editing === 'new') await categoriesApi.create(data)
      else await categoriesApi.update(editing.id, data)
      setEditing(null)
      await reload()
    } catch (error) {
      setFormError(getErrorMessage(error))
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (category: Category) => {
    try {
      await categoriesApi.remove(category.id)
      await reload()
    } catch (error) {
      setMessage(getErrorMessage(error))
    }
  }

  return (
    <IonPage>
      <WebNavigation />

      <PageContent>
        <div className="admin-page">
          <header className="admin-page__header">
            <h1>관리자 페이지</h1>
            <p>{state.user?.first_name || state.user?.username}님, 환영합니다.</p>
            <IonButton color="light" onClick={() => navigate('/admin/settlements')}>판매자 정산</IonButton>
            <IonButton color="light" onClick={() => navigate('/seller/orders?status=refund')}>환불 신청</IonButton>
            <IonButton color="light" onClick={() => navigate('/admin/inquiries')}>1:1 문의</IonButton>
            <IonButton color="light" onClick={() => navigate('/admin/events')}>이벤트</IonButton>
          </header>

          <section>
            <div className="admin-page__title">
              <h2>카테고리 관리 <small>{categories.length}개</small></h2>
              <IonButton onClick={() => openForm('new')}>
                <IonIcon icon={add} slot="start" /> 새 카테고리
              </IonButton>
            </div>
            <p className="admin-page__hint">
              여기서 바꾸면 메뉴와 홈 화면에 바로 반영됩니다. 이름을 바꾸면 그 카테고리의 상품도 함께 옮겨집니다.
            </p>

            {status === 'loading' && <IonSpinner name="crescent" />}
            {status === 'error' && (
              <div>
                <p>카테고리를 불러오지 못했습니다.</p>
                <IonButton onClick={reload}>다시 시도</IonButton>
              </div>
            )}
            {status === 'ready' && categories.length === 0 && <p>등록된 카테고리가 없습니다.</p>}

            <div className="admin-page__grid">
              {categories.map((category) => (
                <article key={category.id} className="admin-page__card" style={categoryStyle(category.color)}>
                  <span className="admin-page__emoji" aria-hidden="true">
                    {category.emoji}
                  </span>
                  <div className="admin-page__info">
                    <h3><Link to={`/categories/${encodeURIComponent(category.name)}`}>{category.name}</Link></h3>
                    <p>{category.description || '설명이 없습니다.'}</p>
                    <small>상품 {category.products_count ?? 0}개 · 순서 {category.order}</small>
                  </div>
                  <div className="admin-page__buttons">
                    <IonButton
                      size="small"
                      onClick={() => navigate(`/seller/products/new?category=${encodeURIComponent(category.name)}`)}
                    >
                      상품 등록
                    </IonButton>
                    <IonButton
                      size="small"
                      fill="outline"
                      aria-label={`${category.name} 수정`}
                      onClick={() => openForm(category)}
                    >
                      수정
                    </IonButton>
                    <IonButton
                      size="small"
                      fill="clear"
                      color="danger"
                      aria-label={`${category.name} 삭제`}
                      onClick={() => setDeleting(category)}
                    >
                      삭제
                    </IonButton>
                  </div>
                </article>
              ))}
            </div>
          </section>

          <SellerManager />
        </div>

        <IonModal
          className="dialog-modal"
          isOpen={!!editing}
          aria-label="카테고리 편집"
          onDidDismiss={() => setEditing(null)}
        >
          <div className="dialog-modal__body">
            <IonButton
              className="dialog-modal__close"
              fill="clear"
              color="medium"
              aria-label="닫기"
              onClick={() => setEditing(null)}
            >
              <IonIcon icon={close} slot="icon-only" />
            </IonButton>
            <h2>{editing === 'new' ? '새 카테고리' : '카테고리 수정'}</h2>

            <form className="admin-form" onSubmit={handleSave} noValidate>
              <label>
                이름
                <input name="name" value={form.name} onChange={handleChange} maxLength={100} placeholder="예: 버섯류" />
              </label>
              <label>
                설명
                <input name="description" value={form.description} onChange={handleChange} maxLength={200} placeholder="예: 향긋한 국산 버섯" />
              </label>
              <div className="admin-form__row">
                <label>
                  이모지
                  <input name="emoji" value={form.emoji} onChange={handleChange} maxLength={16} placeholder="🍄" />
                </label>
                <label>
                  색상
                  <input name="color" type="color" value={form.color} onChange={handleChange} />
                </label>
                <label>
                  순서
                  <input name="order" type="number" min={0} value={form.order} onChange={handleChange} placeholder="맨 뒤" />
                </label>
              </div>

              {formError && <p role="alert" className="admin-form__error">{formError}</p>}

              <IonButton expand="block" type="submit" disabled={saving}>
                {saving ? '저장 중...' : '저장'}
              </IonButton>
            </form>
          </div>
        </IonModal>

        <IonAlert
          isOpen={!!deleting}
          header="카테고리 삭제"
          message={`'${deleting?.name}' 카테고리를 삭제할까요? 되돌릴 수 없습니다.`}
          buttons={[
            { text: '취소', role: 'cancel' },
            { text: '삭제', role: 'destructive', handler: () => { if (deleting) handleDelete(deleting) } },
          ]}
          onDidDismiss={() => setDeleting(null)}
        />
        <IonAlert
          isOpen={!!message}
          header="삭제하지 못했습니다"
          message={message}
          buttons={['확인']}
          onDidDismiss={() => setMessage('')}
        />
      </PageContent>
    </IonPage>
  )
}

export default AdminPage
