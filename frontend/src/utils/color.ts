import type { CSSProperties } from 'react'

type Rgb = [number, number, number]

/** 흰 글씨와의 명암비. 4.5 이상이면 작은 글씨도 읽힘 */
const contrastWithWhite = ([red, green, blue]: Rgb) => {
  const light = (value: number) => {
    const part = value / 255
    return part <= 0.03928 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4
  }
  return 1.05 / (0.2126 * light(red) + 0.7152 * light(green) + 0.0722 * light(blue) + 0.05)
}

/** 관리자가 밝은 색을 골라도 흰 글씨가 읽히도록, 모자라면 조금씩 어둡게 함 */
export const readableColor = (hex: string): string => {
  const channel = (start: number) => parseInt(hex.slice(start, start + 2), 16)
  let rgb: Rgb = [channel(1), channel(3), channel(5)]
  while (contrastWithWhite(rgb) < 4.5) rgb = [rgb[0] * 0.96, rgb[1] * 0.96, rgb[2] * 0.96]
  return `rgb(${rgb.map(Math.round).join(', ')})`
}

const SEASONS = ['green', 'orange', 'brown', 'blue', 'pink', 'purple']

/** 카테고리가 없는 것에 번호마다 제철 색을 하나씩 정해 줌 */
export const seasonStyle = (id: number) => ({ '--category': `var(--season-${SEASONS[id % SEASONS.length]})` }) as CSSProperties

/** CSS에서 var(--category)로 쓸 카테고리 색 */
export const categoryStyle = (hex: string) => ({ '--category': readableColor(hex) }) as CSSProperties
