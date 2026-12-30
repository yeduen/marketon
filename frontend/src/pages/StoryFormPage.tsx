import React, { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { IonButton, IonSpinner } from '@ionic/react'
import { storiesApi, type Story } from '@/api/stories'
import DetailEditor, { appendDetail, newText, toBlocks } from '@/components/DetailEditor'
import SellerLayout from '@/components/SellerLayout'
import ShopNameFirst from '@/components/ShopNameFirst'
import { getErrorMessage } from '@/utils/errors'
import './ProductFormPage.css'

const StoryForm: React.FC<{ story?: Story }> = ({ story }) => {
  const navigate = useNavigate()
  const [title, setTitle] = useState(story?.title ?? '')
  // 새로 쓸 때는 바로 적을 수 있게 글 한 칸을 열어 둠
  const [body, setBody] = useState(() => (story ? toBlocks(story.body) : [newText()]))
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (saving) return
    let problem = ''
    if (!title.trim()) problem = '제목을 적어주세요.'
    else if (!body.some(block => 'text' in block && block.text.trim())) problem = '이야기를 글로 한 칸 이상 적어주세요.'
    setError(problem)
    if (problem) return

    const data = new FormData()
    data.append('title', title)
    appendDetail(data, body, 'body')
    setSaving(true)
    try {
      const saved = story ? await storiesApi.update(story.id, data) : await storiesApi.create(data)
      navigate(`/farmers/${saved.id}`, { replace: true })
    } catch (err) {
      setError(getErrorMessage(err))
      setSaving(false)
    }
  }

  return (
    <form className="product-form" onSubmit={handleSubmit} noValidate>
      <h1>{story ? '이야기 고치기' : '이야기 쓰기'}</h1>
      <label>
        제목
        <input value={title} onChange={event => setTitle(event.target.value)} maxLength={60} placeholder="예: 서리 내리기 전날의 배밭" />
      </label>
      <DetailEditor
        blocks={body}
        onChange={setBody}
        disabled={saving}
        title="이야기"
        hint="글과 사진을 넣은 순서대로 보여줍니다. 첫 사진은 목록에서 표지가 됩니다."
        placeholder="예: 올해는 봄비가 늦어 꽃이 열흘 늦게 피었습니다."
      />
      {error && <p role="alert" className="product-form__error">{error}</p>}
      <div className="product-form__buttons">
        <IonButton type="button" fill="outline" disabled={saving} onClick={() => navigate(-1)}>취소</IonButton>
        <IonButton type="submit" disabled={saving}>{saving ? '저장 중...' : story ? '저장하기' : '올리기'}</IonButton>
      </div>
    </form>
  )
}

/** 이야기 쓰기(/seller/stories/new)와 고치기(/seller/stories/:id/edit) */
const StoryFormPage: React.FC = () => {
  const { id } = useParams()
  const [story, setStory] = useState<Story>()
  const [error, setError] = useState('')

  useEffect(() => {
    if (!id) return
    let cancelled = false
    setStory(undefined)
    setError('')
    storiesApi.detail(Number(id))
      .then((data) => {
        if (cancelled) return
        if (data.can_edit) setStory(data)
        else setError('이야기를 쓴 사람만 고칠 수 있습니다.')
      })
      .catch(() => { if (!cancelled) setError('이야기를 불러오지 못했습니다.') })
    return () => { cancelled = true }
  }, [id])

  return (
    <SellerLayout>
      {!id && (
        <ShopNameFirst reason="읽는 사람이 누구의 이야기인지 알 수 있어야 합니다. 저장하면 바로 이야기 쓰기로 넘어갑니다.">
          <StoryForm />
        </ShopNameFirst>
      )}
      {id && story && <StoryForm key={story.id} story={story} />}
      {id && !story && (
        <div className="product-form__status">
          {error ? <><p>{error}</p><Link to="/seller/stories">내 이야기 보기</Link></> : <IonSpinner name="crescent" />}
        </div>
      )}
    </SellerLayout>
  )
}

export default StoryFormPage
