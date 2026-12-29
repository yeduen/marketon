import React from 'react'
import './QuantityStepper.css'

interface QuantityStepperProps {
  value: number
  max: number
  onChange: (value: number) => void
  /** 화면을 읽어주는 프로그램이 무엇의 수량인지 알려주는 데 씀 */
  label: string
  disabled?: boolean
}

const QuantityStepper: React.FC<QuantityStepperProps> = ({ value, max, onChange, label, disabled }) => (
  <div className="quantity-stepper" role="group" aria-label={`${label} 수량`}>
    <button type="button" aria-label="하나 빼기" disabled={disabled || value <= 1} onClick={() => onChange(Math.min(value - 1, max))}>−</button>
    <output>{value}</output>
    <button type="button" aria-label="하나 더하기" disabled={disabled || value >= max} onClick={() => onChange(value + 1)}>+</button>
  </div>
)

export default QuantityStepper
