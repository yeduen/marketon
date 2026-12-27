import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { IonContent, IonIcon, IonPage } from '@ionic/react'
import { chevronBack, chevronForward } from 'ionicons/icons'
import WebNavigation from '@/components/WebNavigation'
import { useCategories } from '@/contexts/CategoriesContext'
import './HomePage.css'

const slides = [
  {
    image: 'https://images.unsplash.com/photo-1540420773420-3366772f4999?w=1200&h=600&fit=crop',
    title: '신선한 채소',
    subtitle: '농부가 직접 키운 신선한 채소를 만나보세요',
  },
  {
    image: 'https://images.unsplash.com/photo-1464965911861-746a04b4bca6?w=1200&h=600&fit=crop',
    title: '달콤한 과일',
    subtitle: '자연의 단맛이 가득한 제철 과일',
  },
  {
    image: 'https://images.unsplash.com/photo-1586201375761-83865001e31c?w=1200&h=600&fit=crop',
    title: '유기농 쌀',
    subtitle: '정성껏 기른 친환경 유기농 쌀',
  },
  {
    image: 'https://images.unsplash.com/photo-1519708227418-c8fd9a32b7a2?w=1200&h=600&fit=crop',
    title: '신선한 해산물',
    subtitle: '바다에서 갓 잡은 신선한 해산물',
  },
]

const HomePage: React.FC = () => {
  const navigate = useNavigate()
  const { categories } = useCategories()
  const [currentSlide, setCurrentSlide] = useState(0)

  const moveSlide = (step: number) => {
    setCurrentSlide(prev => (prev + step + slides.length) % slides.length)
  }

  // 자동 슬라이드 (직접 넘기면 4초를 다시 셈)
  useEffect(() => {
    const timer = setTimeout(() => moveSlide(1), 4000)
    return () => clearTimeout(timer)
  }, [currentSlide])

  return (
    <IonPage>
      <WebNavigation />

      <IonContent>
        <section className="home-hero">
          <div className="home-hero__track" style={{ transform: `translateX(-${currentSlide * 100}%)` }}>
            {slides.map((slide, index) => (
              <div
                key={slide.title}
                className="home-hero__slide"
                aria-hidden={index !== currentSlide}
                style={{
                  backgroundImage: `linear-gradient(rgba(0,0,0,0.4), rgba(0,0,0,0.4)), url("${slide.image}")`,
                }}
              >
                <h1>{slide.title}</h1>
                <p>{slide.subtitle}</p>
              </div>
            ))}
          </div>

          <button type="button" className="home-hero__arrow home-hero__arrow--prev" aria-label="이전" onClick={() => moveSlide(-1)}>
            <IonIcon icon={chevronBack} />
          </button>
          <button type="button" className="home-hero__arrow home-hero__arrow--next" aria-label="다음" onClick={() => moveSlide(1)}>
            <IonIcon icon={chevronForward} />
          </button>

          <div className="home-hero__dots">
            {slides.map((slide, index) => (
              <span key={slide.title} className={index === currentSlide ? 'active' : undefined} />
            ))}
          </div>
        </section>

        <section className="home-categories">
          <h2>카테고리별 상품</h2>
          <p>다양한 카테고리의 신선한 농산물을 만나보세요</p>

          <div className="home-categories__grid">
            {categories.map((category) => (
              <button
                type="button"
                key={category.id}
                style={{ background: `linear-gradient(135deg, ${category.color}, color-mix(in srgb, ${category.color} 70%, white))` }}
                onClick={() => navigate(`/categories/${encodeURIComponent(category.name)}`)}
              >
                <span className="home-categories__emoji" aria-hidden="true">{category.emoji}</span>
                <strong>{category.name}</strong>
                <small>{category.description}</small>
              </button>
            ))}
          </div>
        </section>
      </IonContent>
    </IonPage>
  )
}

export default HomePage
