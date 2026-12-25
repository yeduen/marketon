import { fish, gift, leaf, nutrition, restaurant, storefront } from 'ionicons/icons'

export interface Category {
  name: string
  description: string
  icon: string
  emoji: string
  color: string
  lightColor: string
}

// 상품 API를 연결하기 전까지 메뉴와 홈에서 함께 쓰는 고정 목록
export const categories: Category[] = [
  { name: '채소류', description: '신선한 제철 채소', icon: leaf, emoji: '🥬', color: '#4CAF50', lightColor: '#81C784' },
  { name: '과일류', description: '달콤한 제철 과일', icon: storefront, emoji: '🍎', color: '#FF9800', lightColor: '#FFB74D' },
  { name: '곡물류', description: '건강한 유기농 곡물', icon: nutrition, emoji: '🌾', color: '#795548', lightColor: '#A1887F' },
  { name: '수산물', description: '신선한 바다의 선물', icon: fish, emoji: '🐟', color: '#2196F3', lightColor: '#64B5F6' },
  { name: '육류', description: '프리미엄 한우/돼지고기', icon: restaurant, emoji: '🥩', color: '#E91E63', lightColor: '#F06292' },
  { name: '가공식품', description: '농산물 가공품', icon: gift, emoji: '🛍️', color: '#9C27B0', lightColor: '#BA68C8' },
]
