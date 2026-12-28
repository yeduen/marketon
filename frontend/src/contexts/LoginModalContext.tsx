import React, { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { IonButton, IonIcon, IonModal, IonText } from '@ionic/react'
import { close } from 'ionicons/icons'
import SocialLoginButtons from '@/components/SocialLoginButtons'
import LoginPanel from '@/components/LoginPanel'
import RegisterPanel from '@/components/RegisterPanel'
import { useAuth } from '@/contexts/AuthContext'
import '@/theme/dialog.css'

interface LoginModalContextType {
  /** 로그인 창을 엶. redirectTo를 주면 로그인한 뒤 그 화면으로 이동하고, 없으면 보던 화면에 그대로 있음 */
  openLogin: (redirectTo?: string) => void
  /** 회원가입 창을 엶. 회원 종류를 미리 골라 둘 수 있음 */
  openRegister: (memberType?: 'buyer' | 'seller') => void
}

const LoginModalContext = createContext<LoginModalContextType | undefined>(undefined)

export const LoginModalProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { state } = useAuth()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const modalRef = useRef<HTMLIonModalElement>(null)
  const [isOpen, setIsOpen] = useState(false)
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [redirectTo, setRedirectTo] = useState<string>()
  const [memberType, setMemberType] = useState<'buyer' | 'seller'>('buyer')

  const open = useCallback((nextMode: 'login' | 'register', path?: string) => {
    setMode(nextMode)
    setRedirectTo(path)
    setIsOpen(true)
  }, [])

  const value = useMemo<LoginModalContextType>(() => ({
    openLogin: (path) => open('login', path),
    openRegister: (type = 'buyer') => {
      setMemberType(type)
      open('register')
    },
  }), [open])

  // 로그인되면 창을 닫고, 가려던 화면이 있으면 이동
  useEffect(() => {
    if (!isOpen || !state.isAuthenticated) return
    setIsOpen(false)
    if (redirectTo) navigate(redirectTo)
  }, [isOpen, state.isAuthenticated, redirectTo, navigate])

  // 뒤로 가기 등으로 화면이 바뀌면 창도 닫음
  useEffect(() => {
    setIsOpen(false)
  }, [pathname])

  return (
    <LoginModalContext.Provider value={value}>
      {children}
      <IonModal
        ref={modalRef}
        className="dialog-modal"
        isOpen={isOpen}
        // 길게 입력한 가입 내용이 바깥을 잘못 눌러 사라지지 않게 함. 닫기 버튼으로만 닫힘
        backdropDismiss={mode === 'login'}
        aria-label={mode === 'login' ? '로그인' : '회원가입'}
        onDidPresent={() => modalRef.current?.querySelector('ion-input')?.setFocus()}
        onDidDismiss={() => setIsOpen(false)}
      >
        <div className="dialog-modal__body">
          <IonButton
            className="dialog-modal__close"
            fill="clear"
            color="medium"
            aria-label="닫기"
            onClick={() => setIsOpen(false)}
          >
            <IonIcon icon={close} slot="icon-only" />
          </IonButton>
          <h2><span aria-hidden="true">🌱</span> MarketOn {mode === 'login' ? '로그인' : '회원가입'}</h2>
          {mode === 'register' && (
            <>
              <SocialLoginButtons />
              <div className="social-login__or">또는 아이디로 가입</div>
            </>
          )}
          {mode === 'login' ? <LoginPanel returnTo={redirectTo} /> : <RegisterPanel key={memberType} memberType={memberType} />}
          <p className="dialog-modal__switch">
            <IonText color="medium">{mode === 'login' ? '계정이 없으신가요?' : '이미 회원이신가요?'}</IonText>
            <button type="button" onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>
              {mode === 'login' ? '회원가입' : '로그인'}
            </button>
          </p>
        </div>
      </IonModal>
    </LoginModalContext.Provider>
  )
}

export const useLoginModal = (): LoginModalContextType => {
  const context = useContext(LoginModalContext)
  if (!context) {
    throw new Error('useLoginModal must be used within a LoginModalProvider')
  }
  return context
}
