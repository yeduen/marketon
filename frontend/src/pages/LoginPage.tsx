import React, { useEffect } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import AccountCard from '@/components/AccountCard'
import SocialLoginButtons from '@/components/SocialLoginButtons'
import LoginPanel from '@/components/LoginPanel'
import RegisterPanel from '@/components/RegisterPanel'
import { useAuth } from '@/contexts/AuthContext'

// 주소로 바로 들어오거나 로그인이 만료됐을 때 쓰는 화면. 메뉴의 로그인·회원가입 버튼은 창(LoginModalContext)을 띄움
const LoginPage: React.FC<{ mode: 'login' | 'register' }> = ({ mode }) => {
  const { state } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const from = (location.state as any)?.from?.pathname || '/'

  // 로그인되면 원래 가려던 화면으로, 없으면 홈으로 이동
  useEffect(() => {
    if (state.isAuthenticated) {
      navigate(from, { replace: true })
    }
  }, [state.isAuthenticated, navigate, from])

  return (
    <AccountCard heading={<><span aria-hidden="true">🌱</span> MarketOn {mode === 'login' ? '로그인' : '회원가입'}</>}>
      {mode === 'login' ? <LoginPanel returnTo={from} /> : (
        <>
          <SocialLoginButtons returnTo={from} />
          <div className="social-login__or">또는 아이디로 가입</div>
          <RegisterPanel />
        </>
      )}
      <p className="account-card__switch">
        {mode === 'login' ? '계정이 없으신가요? ' : '이미 회원이신가요? '}
        {/* 로그인한 뒤 원래 가려던 화면으로 갈 수 있도록 state를 이어서 넘김 */}
        <Link to={mode === 'login' ? '/register' : '/login'} state={location.state} replace>
          {mode === 'login' ? '회원가입' : '로그인'}
        </Link>
      </p>
    </AccountCard>
  )
}

export default LoginPage
