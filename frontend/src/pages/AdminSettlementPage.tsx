import React, { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { IonAlert, IonButton, IonPage, IonSpinner } from '@ionic/react'
import { settlementsApi, type DueSeller, type DueSettlements } from '@/api/settlements'
import AmountLines from '@/components/AmountLines'
import PaidList from '@/components/PaidList'
import PageContent from '@/components/PageContent'
import WebNavigation from '@/components/WebNavigation'
import { getErrorMessage } from '@/utils/errors'
import { formatPrice } from '@/utils/format'
import './settlement.css'

const describeState = (order: DueSeller['orders'][number]): string => {
  if (order.refund_open) return '환불 신청 확인 중'
  if (order.state === 'held') return '보류 중'
  if (order.state === 'ready') return '정산할 수 있음'
  return `${Number(order.payable_on.slice(5, 7))}월 ${Number(order.payable_on.slice(8))}일부터 정산`
}

/** 관리자가 판매자별로 보낼 돈을 보고, 이체한 뒤 기록하는 화면 */
const AdminSettlementPage: React.FC = () => {
  const [data, setData] = useState<DueSettlements | null>(null)
  const [failed, setFailed] = useState(false)
  const [asking, setAsking] = useState<DueSeller | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    try {
      setData(await settlementsApi.due())
      setFailed(false)
    } catch {
      setFailed(true)
    }
  }, [])
  useEffect(() => { load() }, [load])

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true)
    setError('')
    try {
      await action()
    } catch (err) {
      setError(getErrorMessage(err))
    }
    await load()
    setBusy(false)
  }

  return (
    <IonPage>
      <WebNavigation />
      <PageContent>
        <div className="settlement settlement--admin">
          <header>
            <h1>판매자 정산</h1>
            <Link to="/admin">관리자 페이지로</Link>
          </header>
          <p className="settlement__hint">
            여기서 돈이 나가지는 않습니다. 은행에서 직접 이체한 뒤 '보냈음으로 기록'을 눌러주세요.
          </p>
          {error && <p className="settlement__error" role="alert">{error}</p>}

          {failed ? (
            <>
              <p>정산 내역을 불러오지 못했습니다.</p>
              <IonButton onClick={load}>다시 시도</IonButton>
            </>
          ) : !data ? <IonSpinner name="crescent" /> : (
            <>
              <h2>보낼 금액</h2>
              {data.sellers.length === 0 && <p className="settlement__hint">배송이 끝난 주문 중 정산할 것이 없습니다.</p>}
              {data.sellers.map((seller) => (
                <article key={seller.id} className="settlement__seller">
                  <div className="settlement__account">
                    <h3>{seller.username}</h3>
                    <strong>{formatPrice(seller.ready.amount)}</strong>
                  </div>
                  {seller.ready.count > 0 && <AmountLines amounts={seller.ready} />}
                  {seller.account ? (
                    <p>
                      {seller.account.bank} <strong>{seller.account.number}</strong> {seller.account.holder}
                      <small> ({new Date(seller.account.updated_at).toLocaleDateString('ko-KR', { dateStyle: 'medium' })}에 등록한 계좌)</small>
                    </p>
                  ) : <p className="settlement__error">판매자가 아직 계좌를 등록하지 않았습니다.</p>}

                  <ul>
                    {seller.orders.map((order) => (
                      <li key={order.id}>
                        <span>{order.order_number}<small>{describeState(order)}{order.refund_amount > 0 && `, ${formatPrice(order.refund_amount)} 환불함`}</small></span>
                        <span>{formatPrice(order.amount)}</span>
                        {order.refund_open ? <Link to="/seller/orders?status=refund">신청 보기</Link> : <IonButton
                          size="small"
                          fill="clear"
                          color={order.state === 'held' ? 'primary' : 'danger'}
                          disabled={busy}
                          onClick={() => run(() => settlementsApi.hold(order.id, order.state !== 'held'))}
                        >
                          {order.state === 'held' ? '보류 풀기' : '보류'}
                        </IonButton>}
                      </li>
                    ))}
                  </ul>
                  {seller.ready.count > 0 && (
                    <IonButton disabled={busy || !seller.account} onClick={() => setAsking(seller)}>보냈음으로 기록</IonButton>
                  )}
                </article>
              ))}

              <h2>보낸 내역</h2>
              <PaidList paid={data.paid} showSeller />
            </>
          )}
        </div>

        {/* IonAlert는 한 번 띄운 뒤에는 바뀐 문구를 반영하지 않으므로, 띄울 때마다 새로 만듦 */}
        {asking && (
          <IonAlert
            isOpen
            header="정산 기록"
            message={`${asking.username} 판매자에게 ${formatPrice(asking.ready.amount)}을 이미 이체했나요? 기록하면 되돌릴 수 없습니다.`}
            buttons={[{ text: '아니요', role: 'cancel' }, { text: '이체했음', role: 'confirm' }]}
            onDidDismiss={({ detail }) => {
              setAsking(null)
              if (detail.role === 'confirm') run(() => settlementsApi.record(asking.id, asking.ready.amount))
            }}
          />
        )}
      </PageContent>
    </IonPage>
  )
}

export default AdminSettlementPage
