import type { EventSummary } from '@/api/events'

export const eventLabels: Record<EventSummary['status'], string> = {
  upcoming: '시작 전',
  ongoing: '진행 중',
  ended: '끝난 이벤트',
}

/** 예: '2026년 12월 30일부터 2027년 1월 5일까지'. 같은 해면 뒤의 해는 뺌 */
export const describePeriod = ({ starts_on, ends_on }: Pick<EventSummary, 'starts_on' | 'ends_on'>) => {
  const show = (day: string, withYear: boolean) => {
    const [year, month, date] = day.split('-').map(Number)
    return `${withYear ? `${year}년 ` : ''}${month}월 ${date}일`
  }
  if (starts_on === ends_on) return `${show(starts_on, true)} 하루`
  const start = `${show(starts_on, true)}부터`
  return ends_on ? `${start} ${show(ends_on, ends_on.slice(0, 4) !== starts_on.slice(0, 4))}까지` : start
}
