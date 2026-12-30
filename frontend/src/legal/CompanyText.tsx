import React from 'react'
import { company, type CompanyField } from './company'

/** 회사 정보 한 칸. 아직 적지 않았으면 [상호]처럼 빈칸임을 표시함 */
const CompanyText: React.FC<{ field: CompanyField; blank?: string }> = ({ field, blank }) => {
  const { label, value } = company[field]
  return value ? <>{value}</> : <span className="company-blank">[{blank ?? label}]</span>
}

export default CompanyText
