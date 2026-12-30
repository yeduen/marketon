import React, { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { IonButton, IonPage, IonSpinner } from '@ionic/react'
import { eventsApi, type ShopEvent } from '@/api/events'
import DetailEditor, { appendDetail, newText, toBlocks } from '@/components/DetailEditor'
import PageContent from '@/components/PageContent'
import WebNavigation from '@/components/WebNavigation'
import { getErrorMessage } from '@/utils/errors'
import '@/components/Post.css'
import './ProductFormPage.css'

const EventForm: React.FC<{ event?: ShopEvent }> = ({ event }) => {
  const navigate = useNavigate()
  const [form, setForm] = useState({
    title: event?.title ?? '',
    starts_on: event?.starts_on ?? '',
    ends_on: event?.ends_on ?? '',
  })
  const [body, setBody] = useState(() => (event ? toBlocks(event.body) : [newText()]))
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const handleChange = ({ target: { name, value } }: React.ChangeEvent<HTMLInputElement>) => {
    setForm(prev => ({ ...prev, [name]: value }))
    setError('')
  }

  const validate = (): string => {
    if (!form.title.trim()) return '제목을 적어주세요.'
    if (!form.starts_on) return '시작하는 날을 골라주세요.'
    if (form.ends_on && form.ends_on < form.starts_on) return '끝나는 날은 시작하는 날보다 빠를 수 없습니다.'
    if (!body.some(block => !('text' in block) || block.text.trim())) return '내용을 글이나 사진으로 한 칸 이상 넣어주세요.'
    return ''
  }

  const handleSubmit = async (submit: React.FormEvent) => {
    submit.preventDefault()
    if (saving) return
    const problem = validate()
    setError(problem)
    if (problem) return

    const data = new FormData()
    Object.entries(form).forEach(([key, value]) => data.append(key, value))
    appendDetail(data, body, 'body')
    setSaving(true)
    try {
      const saved = event ? await eventsApi.update(event.id, data) : await eventsApi.create(data)
      navigate(`/events/${saved.id}`, { replace: true })
    } catch (err) {
      setError(getErrorMessage(err))
      setSaving(false)
    }
  }

  return (
    <form className="product-form" onSubmit={handleSubmit} noValidate>
      <h1>{event ? '이벤트 고치기' : '이벤트 올리기'}</h1>
      <label>
        제목
        <input name="title" value={form.title} onChange={handleChange} maxLength={60} placeholder="예: 설맞이 과일 선물전" />
      </label>
      <div className="product-form__row post-form__dates">
        <label>
          시작하는 날
          <input type="date" name="starts_on" value={form.starts_on} onChange={handleChange} />
        </label>
        <label>
          끝나는 날 (비워 두면 계속)
          <input type="date" name="ends_on" value={form.ends_on} onChange={handleChange} />
        </label>
      </div>
      <DetailEditor
        blocks={body}
        onChange={setBody}
        disabled={saving}
        title="내용"
        hint="글과 사진을 넣은 순서대로 보여줍니다. 첫 사진은 목록에서 표지가 됩니다."
        placeholder="예: 이번 주에는 전남 농가의 배송비를 받지 않습니다."
      />
      {error && <p role="alert" className="product-form__error">{error}</p>}
      <div className="product-form__buttons">
        <IonButton type="button" fill="outline" disabled={saving} onClick={() => navigate(-1)}>취소</IonButton>
        <IonButton type="submit" disabled={saving}>{saving ? '저장 중...' : event ? '저장하기' : '올리기'}</IonButton>
      </div>
    </form>
  )
}

/** 이벤트 올리기(/admin/events/new)와 고치기(/admin/events/:id/edit) */
const EventFormPage: React.FC = () => {
  const { id } = useParams()
  const [event, setEvent] = useState<ShopEvent>()
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (!id) return
    let cancelled = false
    setEvent(undefined)
    setFailed(false)
    eventsApi.detail(Number(id))
      .then((data) => { if (!cancelled) setEvent(data) })
      .catch(() => { if (!cancelled) setFailed(true) })
    return () => { cancelled = true }
  }, [id])

  return (
    <IonPage>
      <WebNavigation />
      <PageContent>
        {(!id || event) && <EventForm key={event?.id} event={event} />}
        {id && !event && (
          <div className="product-form__status">
            {failed ? <><p>이벤트를 불러오지 못했습니다.</p><Link to="/admin/events">이벤트 관리로</Link></> : <IonSpinner name="crescent" />}
          </div>
        )}
      </PageContent>
    </IonPage>
  )
}

export default EventFormPage
