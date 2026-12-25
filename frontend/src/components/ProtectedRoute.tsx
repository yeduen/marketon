import React from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { IonContent, IonSpinner, IonText } from '@ionic/react'

interface ProtectedRouteProps {
  component: React.ComponentType<any>
  fallbackPath?: string
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  component: Component,
  fallbackPath = '/login'
}) => {
  const { state } = useAuth()
  const { isAuthenticated, isLoading } = state
  const location = useLocation()

  // 로딩 중일 때
  if (isLoading) {
    return (
      <IonContent className="ion-padding">
        {/* IonLoading은 화면 이동 후에도 남아 로그인 화면을 가려서 쓰지 않음 */}
        <div style={{ textAlign: 'center', marginTop: '50px' }}>
          <IonSpinner name="crescent" />
          <br />
          <IonText color="medium">불러오는 중...</IonText>
        </div>
      </IonContent>
    )
  }

  // 인증되지 않은 사용자는 로그인 페이지로 리다이렉트
  if (!isAuthenticated) {
    return (
      <Navigate
        to={fallbackPath}
        state={{ from: location }}
        replace
      />
    )
  }

  // 인증된 사용자는 컴포넌트 렌더링
  return <Component />
}

export default ProtectedRoute
