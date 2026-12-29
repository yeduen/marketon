import React, { useEffect, useState } from 'react'
import { refundsApi } from '@/api/refunds'

/** 환불 신청 사진. 로그인한 사람만 받을 수 있어서 직접 받아 보여줌. 누르면 크게 열림 */
const RefundPhoto: React.FC<{ order: number; photo: number; name: string }> = ({ order, photo, name }) => {
  const [url, setUrl] = useState('')
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let cancelled = false
    let created = ''
    refundsApi.photo(order, photo)
      .then((blob) => {
        if (cancelled) return
        created = URL.createObjectURL(blob)
        setUrl(created)
      })
      .catch(() => { if (!cancelled) setFailed(true) })
    return () => {
      cancelled = true
      if (created) URL.revokeObjectURL(created)
    }
  }, [order, photo])

  if (failed) return <small>사진을 불러오지 못했습니다.</small>
  return <figure>{url && <a href={url} target="_blank" rel="noopener"><img src={url} alt={name} /></a>}</figure>
}

export default RefundPhoto
