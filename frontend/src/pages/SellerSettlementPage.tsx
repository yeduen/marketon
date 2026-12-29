import React, { useEffect, useState } from 'react'
import { IonButton, IonSpinner } from '@ionic/react'
import { settlementsApi, type MySettlements, type Stage } from '@/api/settlements'
import AmountLines from '@/components/AmountLines'
import PaidList from '@/components/PaidList'
import PayoutAccountForm from '@/components/PayoutAccountForm'
import SellerLayout from '@/components/SellerLayout'
import { formatPrice } from '@/utils/format'
import './settlement.css'

/** 판매자가 받을 돈과 받은 돈 */
const SellerSettlementPage: React.FC = () => {
  const [data, setData] = useState<MySettlements | null>(null)
  const [failed, setFailed] = useState(false)

  const load = () => {
    setFailed(false)
    settlementsApi.mine().then(setData).catch(() => setFailed(true))
  }
  useEffect(load, [])

  const waiting: { stage: Stage; title: string; hint: string }[] = [
    { stage: 'progress', title: '배송이 끝나지 않은 주문', hint: '배송 완료로 바꾸면 다음으로 넘어갑니다.' },
    { stage: 'confirming', title: '구매 확정을 기다리는 주문', hint: `배송이 끝나고 ${data?.confirm_days}영업일이 지나면 정산할 수 있습니다.` },
    { stage: 'held', title: '정산이 보류된 주문', hint: '환불 신청이 들어왔거나 관리자가 확인하고 있는 주문입니다.' },
  ]

  return (
    <SellerLayout>
      <div className="settlement">
        <h1>정산</h1>
        {failed && (
          <>
            <p>정산 내역을 불러오지 못했습니다.</p>
            <IonButton onClick={load}>다시 시도</IonButton>
          </>
        )}
        {!failed && !data && <IonSpinner name="crescent" />}
        {!failed && data && (
          <>
            <p className="settlement__hint">
              상품값의 {data.commission_percent}%만 수수료로 뺍니다. 배송비에는 수수료가 없고, 카드 결제 수수료도 마켓온이 냅니다.
              환불한 금액은 빼고 계산합니다.
            </p>

            <section className="settlement__ready">
              <h2>이번에 받을 금액 <small>주문 {data.stages.ready.count}건</small></h2>
              <strong>{formatPrice(data.stages.ready.amount)}</strong>
              {data.stages.ready.count > 0 && <AmountLines amounts={data.stages.ready} />}
            </section>

            <h2>아직 기다리는 금액</h2>
            <ul className="seller__todo">
              {waiting.filter(({ stage }) => stage !== 'held' || data.stages.held.count > 0).map(({ stage, title, hint }) => (
                <li key={stage} className="settlement__waiting">
                  <div><span>{title}</span><small>{hint}</small></div>
                  <div><strong>{formatPrice(data.stages[stage].amount)}</strong><small>{data.stages[stage].count}건</small></div>
                </li>
              ))}
            </ul>

            <h2>받을 계좌</h2>
            <PayoutAccountForm account={data.account} onSave={account => setData({ ...data, account })} />

            <h2>받은 내역</h2>
            <PaidList paid={data.paid} />
          </>
        )}
      </div>
    </SellerLayout>
  )
}

export default SellerSettlementPage
