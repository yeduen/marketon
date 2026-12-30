import React, { useEffect, useState } from 'react'
import '@/pages/shop.css'

interface PhotoPickerProps {
  photos: File[]
  max: number
  disabled: boolean
  onChange: (photos: File[]) => void
  /** 너무 많이 골랐으면 그 까닭, 아니면 빈 문자열 */
  onProblem: (problem: string) => void
}

/** 올릴 사진을 고르고 미리 보는 칸 */
const PhotoPicker: React.FC<PhotoPickerProps> = ({ photos, max, disabled, onChange, onProblem }) => {
  const [previews, setPreviews] = useState<string[]>([])

  useEffect(() => {
    const urls = photos.map(photo => URL.createObjectURL(photo))
    setPreviews(urls)
    return () => urls.forEach(url => URL.revokeObjectURL(url))
  }, [photos])

  const addPhotos = (event: React.ChangeEvent<HTMLInputElement>) => {
    const added = [...photos, ...Array.from(event.target.files || [])]
    // 같은 사진을 지웠다가 다시 고를 수 있게 비움
    event.target.value = ''
    onProblem(added.length > max ? `사진은 ${max}장까지 올릴 수 있습니다.` : '')
    onChange(added.slice(0, max))
  }

  return (
    <div className="shop__photos">
      {photos.map((photo, index) => (
        <figure key={previews[index] || index}>
          <img src={previews[index]} alt={`올릴 사진 ${index + 1}`} />
          <button
            type="button"
            disabled={disabled}
            aria-label={`사진 ${index + 1} 빼기`}
            onClick={() => onChange(photos.filter(other => other !== photo))}
          >
            빼기
          </button>
        </figure>
      ))}
      {photos.length < max && (
        <label className="shop__add-photo">
          사진 추가
          <input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={disabled} onChange={addPhotos} />
        </label>
      )}
    </div>
  )
}

export default PhotoPicker
