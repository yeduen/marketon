import React from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth, type User } from '@/contexts/AuthContext'
import { IonContent, IonSpinner, IonText } from '@ionic/react'

interface ProtectedRouteProps {
  component: React.ComponentType<any>
  fallbackPath?: string
  /** 로그인한 사람 중 이 조건에 맞는 사람만 볼 수 있음 (utils/roles) */
  allow?: (user: User | null) => boolean
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  component: Component,
  fallbackPath = '/login',
  allow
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

  // 화면만 가리는 것이고, 실제 권한은 서버가 요청마다 다시 확인함
  if (allow && !allow(state.user)) {
    return <Navigate to="/" replace />
  }

  // 인증된 사용자는 컴포넌트 렌더링
  return <Component />
}

export default ProtectedRoute
