import React, { useEffect, useState } from 'react'
import { IonButton, IonSpinner } from '@ionic/react'
import { membersApi, type Member } from '@/api/members'
import { getErrorMessage } from '@/utils/errors'
import { formatPhone } from '@/utils/format'
import '@/pages/AdminPage.css'

/** 관리자 페이지에서 회원을 입점 판매자로 지정하거나 해제하는 부분 */
const SellerManager: React.FC = () => {
  const [searchInput, setSearchInput] = useState('')
  const [query, setQuery] = useState({ search: '', page: 1 })
  const [members, setMembers] = useState<Member[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [savingId, setSavingId] = useState<number | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError('')
    membersApi.list(query)
      .then((data) => {
        if (cancelled) return
        setMembers(prev => (query.page === 1 ? data.results : [...prev, ...data.results]))
        setTotal(data.count)
      })
      .catch((err) => {
        if (!cancelled) setError(getErrorMessage(err))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => { cancelled = true }
  }, [query])

  const handleSearch = (event: React.FormEvent) => {
    event.preventDefault()
    setQuery({ search: searchInput.trim(), page: 1 })
  }

  const updateMember = async (member: Member, data: Parameters<typeof membersApi.update>[1]) => {
    setSavingId(member.id)
    setError('')
    try {
      const updated = await membersApi.update(member.id, data)
      setMembers(prev => prev.map(item => (item.id === updated.id ? updated : item)))
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setSavingId(null)
    }
  }

  return (
    <section>
      <div className="admin-page__title">
        <h1>판매자 승인 <small>회원 {total}명</small></h1>
        <form className="admin-page__search" role="search" onSubmit={handleSearch}>
          <input
            type="search"
            aria-label="회원 검색"
            placeholder="아이디 또는 이메일"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
          <IonButton type="submit" size="small" fill="outline">검색</IonButton>
        </form>
      </div>
      <p className="admin-page__hint">승인하거나 지정한 판매자만 상품을 등록할 수 있습니다. 판매자로 가입한 회원은 맨 위에 나옵니다.</p>

      {error && <p role="alert" className="admin-form__error">{error}</p>}

      <ul className="admin-page__members">
        {members.map((member) => (
          <li key={member.id}>
            <div>
              <strong>{member.username}</strong>
              {member.is_seller && <span className="admin-page__badge">판매자</span>}
              {member.is_staff && <span className="admin-page__badge">관리자</span>}
              {member.seller_requested && <span className="admin-page__badge admin-page__badge--waiting">승인 대기</span>}
              <small>{[member.email, formatPhone(member.phone_number), member.address].filter(Boolean).map(text => <span key={text}>{text}</span>)}</small>
            </div>
            {member.seller_requested && (
              <div className="admin-page__decision">
                <IonButton
                  size="small"
                  disabled={savingId === member.id}
                  onClick={() => updateMember(member, { is_seller: true })}
                >
                  승인
                </IonButton>
                <IonButton
                  size="small"
                  fill="clear"
                  color="danger"
                  disabled={savingId === member.id}
                  onClick={() => updateMember(member, { seller_requested: false })}
                >
                  거절
                </IonButton>
              </div>
            )}
            {!member.is_staff && !member.seller_requested && (
              <IonButton
                size="small"
                fill={member.is_seller ? 'clear' : 'outline'}
                color={member.is_seller ? 'danger' : 'primary'}
                disabled={savingId === member.id}
                onClick={() => updateMember(member, { is_seller: !member.is_seller })}
              >
                {member.is_seller ? '판매자 해제' : '판매자로 지정'}
              </IonButton>
            )}
          </li>
        ))}
      </ul>

      {loading && <IonSpinner name="crescent" />}
      {!loading && !error && members.length === 0 && <p>찾는 회원이 없습니다.</p>}
      {!loading && members.length < total && (
        <IonButton fill="outline" onClick={() => setQuery(prev => ({ ...prev, page: prev.page + 1 }))}>더 보기</IonButton>
      )}
    </section>
  )
}

export default SellerManager
