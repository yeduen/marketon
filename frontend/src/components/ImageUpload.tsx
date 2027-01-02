import React, { useState, useRef, useCallback } from 'react'
import { IonButton, IonIcon, IonToast } from '@ionic/react'
import { imagesOutline, reorderThree, star, starOutline, trash } from 'ionicons/icons'
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from '@dnd-kit/core'
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  rectSortingStrategy,
} from '@dnd-kit/sortable'
import {
  useSortable,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import './ImageUpload.css'

export interface ImageFile {
  id: string
  file: File
  preview: string
  altText: string
  order: number
  isMain: boolean
}

interface ImageUploadProps {
  images: ImageFile[]
  onImagesChange: (images: ImageFile[]) => void
  maxImages?: number
  accept?: string
  disabled?: boolean
  loading?: boolean
}

type SortableItemProps = {
  image: ImageFile;
  onRemove: (id: string) => void;
  onSetMain: (id: string) => void;
  onUpdateAltText: (id: string, altText: string) => void;
  loading: boolean;
};

// SortableItem 컴포넌트
function SortableItem({
  image,
  onRemove,
  onSetMain,
  onUpdateAltText,
  loading
}: SortableItemProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: image.id })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.8 : 1,
  }

  return (
    <li ref={setNodeRef} style={style}>
      <div className="image-upload__tools">
        <strong>{image.isMain ? '대표 사진' : `${image.order + 1}번 사진`}</strong>
        <IonButton
          size="small"
          fill="clear"
          aria-label={`${image.order + 1}번 사진을 대표로`}
          onClick={() => onSetMain(image.id)}
          disabled={image.isMain || loading}
        >
          <IonIcon icon={image.isMain ? star : starOutline} slot="icon-only" />
        </IonButton>
        <IonButton
          size="small"
          fill="clear"
          color="danger"
          aria-label={`${image.order + 1}번 사진 빼기`}
          onClick={() => onRemove(image.id)}
          disabled={loading}
        >
          <IonIcon icon={trash} slot="icon-only" />
        </IonButton>
      </div>
      <img src={image.preview} alt={image.altText} />
      <div {...attributes} {...listeners} className="image-upload__handle" aria-label={`${image.order + 1}번 사진 순서 바꾸기`}>
        <IonIcon icon={reorderThree} aria-hidden="true" /> 끌어서 순서 바꾸기
      </div>
      <label>
        사진 설명
        <input
          value={image.altText}
          onChange={event => onUpdateAltText(image.id, event.target.value)}
          placeholder="예: 잘 익은 딸기"
        />
      </label>
    </li>
  )
}

function ImageUpload({
  images,
  onImagesChange,
  maxImages = 10,
  accept = 'image/*',
  disabled = false,
  loading = false
}: ImageUploadProps) {
  const [showToast, setShowToast] = useState(false)
  const [toastMessage, setToastMessage] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)

  const showMessage = (message: string) => {
    setToastMessage(message)
    setShowToast(true)
  }

  const handleFileSelect = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files
    if (!files) return

    const newImages: ImageFile[] = []
    const currentCount = images.length

    for (let i = 0; i < files.length && currentCount + newImages.length < maxImages; i++) {
      const file = files[i]
      if (!file) continue
      
      // 파일 타입 검증
      if (!file.type.startsWith('image/')) {
        showMessage(`사진 파일만 넣을 수 있습니다: ${file.name}`)
        continue
      }

      // 파일 크기 검증 (5MB 제한)
      if (file.size > 5 * 1024 * 1024) {
        showMessage(`5MB가 넘어 넣지 못했습니다: ${file.name}`)
        continue
      }

      const imageFile: ImageFile = {
        id: `temp-${Date.now()}-${i}`,
        file,
        preview: URL.createObjectURL(file),
        altText: file.name.replace(/\.[^/.]+$/, ''), // 확장자 제거
        order: currentCount + newImages.length,
        isMain: currentCount + newImages.length === 0 // 첫 번째 이미지를 메인으로
      }

      newImages.push(imageFile)
    }

    if (newImages.length > 0) {
      const updatedImages = [...images, ...newImages]
      onImagesChange(updatedImages)
      showMessage(`사진 ${newImages.length}장을 추가했습니다.`)
    }

    // 파일 입력 초기화
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }, [images, maxImages, onImagesChange])

  const removeImage = useCallback((id: string) => {
    const updatedImages = images.filter(img => img.id !== id)
    
    // 메인 이미지가 삭제된 경우 첫 번째 이미지를 메인으로 설정
    if (updatedImages.length > 0 && !updatedImages.some(img => img.isMain)) {
      const firstImage = updatedImages[0]
      if (firstImage) {
        firstImage.isMain = true
      }
    }
    
    // 순서 재정렬
    updatedImages.forEach((img, index) => {
      img.order = index
    })
    
    onImagesChange(updatedImages)
    showMessage('사진을 뺐습니다.')
  }, [images, onImagesChange])

  const setMainImage = useCallback((id: string) => {
    const updatedImages = images.map(img => ({
      ...img,
      isMain: img.id === id
    }))
    onImagesChange(updatedImages)
    showMessage('대표 사진을 바꿨습니다.')
  }, [images, onImagesChange])

  const updateAltText = useCallback((id: string, altText: string) => {
    const updatedImages = images.map(img =>
      img.id === id ? { ...img, altText } : img
    )
    onImagesChange(updatedImages)
  }, [images, onImagesChange])

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  )

  const handleDragEnd = useCallback((event: DragEndEvent) => {
    const { active, over } = event

    if (active.id !== over?.id) {
      const oldIndex = images.findIndex(img => img.id === active.id)
      const newIndex = images.findIndex(img => img.id === over?.id)

      if (oldIndex !== -1 && newIndex !== -1) {
        const newImages = arrayMove(images, oldIndex, newIndex)
        
        // 순서 업데이트
        newImages.forEach((item, index) => {
          item.order = index
        })

        onImagesChange(newImages)
        showMessage('사진 순서를 바꿨습니다.')
      }
    }
  }, [images, onImagesChange])

  const openFileDialog = () => {
    fileInputRef.current?.click()
  }

  const remainingSlots = maxImages - images.length

  return (
    <>
      <fieldset className="image-upload" disabled={disabled}>
        <legend>상품 사진</legend>
        <p>상품 목록과 상품 화면 맨 위에 보입니다.</p>

        {images.length > 0 && (
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext
              items={images.map(img => img.id)}
              strategy={rectSortingStrategy}
            >
              <ul>
                {images.map((image) => (
                  <SortableItem
                    key={image.id}
                    image={image}
                    onRemove={removeImage}
                    onSetMain={setMainImage}
                    onUpdateAltText={updateAltText}
                    loading={loading || disabled}
                  />
                ))}
              </ul>
            </SortableContext>
          </DndContext>
        )}

        {remainingSlots > 0 && (
          <button type="button" className="image-upload__add" disabled={disabled || loading} onClick={openFileDialog}>
            <IonIcon icon={imagesOutline} aria-hidden="true" />
            <strong>사진 추가</strong>
            <span>JPG, PNG, GIF를 한 장에 5MB까지, {images.length > 0 ? `${remainingSlots}장 더` : `${maxImages}장까지`} 넣을 수 있습니다.</span>
          </button>
        )}

        {/* 숨겨진 파일 입력 */}
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept={accept}
          onChange={handleFileSelect}
          hidden
          aria-label="상품 사진"
          disabled={disabled}
        />
      </fieldset>

      <IonToast
        isOpen={showToast}
        onDidDismiss={() => setShowToast(false)}
        message={toastMessage}
        duration={2000}
      />
    </>
  )
}

export default ImageUpload
