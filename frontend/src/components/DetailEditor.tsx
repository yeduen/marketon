import React, { useRef, useState } from 'react'
import { IonButton, IonIcon } from '@ionic/react'
import { arrowDown, arrowUp, image as imageIcon, text as textIcon, trash } from 'ionicons/icons'
import type { DetailBlockInfo } from '@/api/products'
import './DetailEditor.css'

// backend/apps/products/detail.py와 같은 값
const MAX_BLOCKS = 30
const MAX_TEXT = 5000
const MAX_PHOTO_MB = 10
const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp']

/** 상세페이지의 한 칸: 글, 새로 고른 사진, 이미 올린 사진 */
export type DetailBlock = { key: string } & (
  | { text: string }
  | { file: File; url: string }
  | { id: number; url: string }
)

let lastKey = 0
const newKey = () => `block-${lastKey += 1}`

export const newText = (): DetailBlock => ({ key: newKey(), text: '' })

export const toBlocks = (saved: DetailBlockInfo[] = []): DetailBlock[] => saved.map(({ id, text, image_url }) => (
  image_url ? { key: newKey(), id, url: image_url } : { key: newKey(), text }))

/** 서버가 받는 모양으로 바꿔 넣음: 순서는 name에, 새 사진 파일은 detail_0 같은 이름으로 따로 */
export const appendDetail = (data: FormData, blocks: DetailBlock[], name = 'detail') => {
  data.append(name, JSON.stringify(blocks.map((block, index) => {
    if ('text' in block) return { text: block.text }
    if ('id' in block) return { id: block.id }
    data.append(`${name}_${index}`, block.file)
    return { file: `${name}_${index}` }
  })))
}

interface DetailEditorProps {
  blocks: DetailBlock[]
  onChange: (blocks: DetailBlock[]) => void
  disabled?: boolean
  title?: string
  hint?: string
  placeholder?: string
}

/** 상품의 상세페이지와 농부스토리의 본문을 만드는 부분. 글과 사진을 위에서부터 쌓음 */
const DetailEditor: React.FC<DetailEditorProps> = ({
  blocks,
  onChange,
  disabled,
  title = '상세페이지',
  hint = '상품 화면 아래쪽에 크게 보입니다. 글과 사진을 넣은 순서대로 이어서 보여줍니다.',
  placeholder = '예: 새벽에 거둔 감자를 그날 바로 보내드립니다.',
}) => {
  const fileInput = useRef<HTMLInputElement>(null)
  const [problem, setProblem] = useState('')
  const room = MAX_BLOCKS - blocks.length

  const addPhotos = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || [])
    // 같은 사진을 다시 고를 수 있게 비움
    event.target.value = ''
    const good = files.filter(({ type, size }) => PHOTO_TYPES.includes(type) && size <= MAX_PHOTO_MB * 1024 * 1024)
    const problems: string[] = []
    if (good.length < files.length) problems.push(`JPG, PNG, GIF, WEBP이고 ${MAX_PHOTO_MB}MB 이하인 사진만 넣었습니다.`)
    if (good.length > room) problems.push(`글과 사진은 ${MAX_BLOCKS}개까지 넣을 수 있어 나머지는 뺐습니다.`)
    setProblem(problems.join(' '))
    onChange([...blocks, ...good.slice(0, room).map(file => ({ key: newKey(), file, url: URL.createObjectURL(file) }))])
  }

  const move = (index: number, by: 1 | -1) => {
    const next = [...blocks]
    const [block] = next.splice(index, 1)
    next.splice(index + by, 0, block!)
    onChange(next)
  }

  const remove = (block: DetailBlock) => {
    if ('file' in block) URL.revokeObjectURL(block.url)
    setProblem('')
    onChange(blocks.filter(({ key }) => key !== block.key))
  }

  return (
    <fieldset className="detail-editor" disabled={disabled}>
      <legend>{title}</legend>
      <p>{hint}</p>
      <ol>
        {blocks.map((block, index) => {
          const name = `${index + 1}번째 ${'text' in block ? '글' : '사진'}`
          return (
            <li key={block.key}>
              <div className="detail-editor__tools">
                <strong>{index + 1}. {'text' in block ? '글' : '사진'}</strong>
                <IonButton type="button" size="small" fill="clear" aria-label={`${name} 위로`} disabled={disabled || index === 0} onClick={() => move(index, -1)}>
                  <IonIcon icon={arrowUp} slot="icon-only" />
                </IonButton>
                <IonButton type="button" size="small" fill="clear" aria-label={`${name} 아래로`} disabled={disabled || index === blocks.length - 1} onClick={() => move(index, 1)}>
                  <IonIcon icon={arrowDown} slot="icon-only" />
                </IonButton>
                <IonButton type="button" size="small" fill="clear" color="danger" aria-label={`${name} 지우기`} disabled={disabled} onClick={() => remove(block)}>
                  <IonIcon icon={trash} slot="icon-only" />
                </IonButton>
              </div>
              {'text' in block ? (
                <textarea
                  aria-label={name}
                  rows={5}
                  maxLength={MAX_TEXT}
                  value={block.text}
                  onChange={event => onChange(blocks.map(item => (item.key === block.key ? { key: item.key, text: event.target.value } : item)))}
                  placeholder={placeholder}
                />
              ) : (
                <img src={block.url} alt={name} />
              )}
            </li>
          )
        })}
      </ol>
      {problem && <p role="alert" className="product-form__error">{problem}</p>}
      <div className="detail-editor__add">
        <IonButton type="button" fill="outline" disabled={disabled || room <= 0} onClick={() => onChange([...blocks, newText()])}>
          <IonIcon icon={textIcon} slot="start" />글 넣기
        </IonButton>
        <IonButton type="button" fill="outline" disabled={disabled || room <= 0} onClick={() => fileInput.current?.click()}>
          <IonIcon icon={imageIcon} slot="start" />사진 넣기
        </IonButton>
      </div>
      <input ref={fileInput} type="file" accept={PHOTO_TYPES.join(',')} multiple hidden aria-label={`${title} 사진`} onChange={addPhotos} />
    </fieldset>
  )
}

export default DetailEditor
