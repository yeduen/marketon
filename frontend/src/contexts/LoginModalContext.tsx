import React, { createContext, ReactNode, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { IonButton, IonIcon, IonModal } from '@ionic/react'
import { close } from 'ionicons/icons'
import LoginPanel from '@/components/LoginPanel'
import { useAuth } from '@/contexts/AuthContext'
import '@/theme/dialog.css'

/** 로그인 창을 엶. redirectTo를 주면 로그인한 뒤 그 화면으로 이동하고, 없으면 보던 화면에 그대로 있음 */
type OpenLogin = (redirectTo?: string) => void

const LoginModalContext = createContext<OpenLogin | undefined>(undefined)

export const LoginModalProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { state } = useAuth()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const modalRef = useRef<HTMLIonModalElement>(null)
  const [isOpen, setIsOpen] = useState(false)
  const [redirectTo, setRedirectTo] = useState<string>()

  const openLogin = useCallback<OpenLogin>((path) => {
    setRedirectTo(path)
    setIsOpen(true)
  }, [])

  // 로그인되면 창을 닫고, 가려던 화면이 있으면 이동
  useEffect(() => {
    if (!isOpen || !state.isAuthenticated) return
    setIsOpen(false)
    if (redirectTo) navigate(redirectTo)
  }, [isOpen, state.isAuthenticated, redirectTo, navigate])

  // 회원가입 링크나 뒤로 가기로 화면이 바뀌면 창도 닫음
  useEffect(() => {
    setIsOpen(false)
  }, [pathname])

  return (
    <LoginModalContext.Provider value={openLogin}>
      {children}
      <IonModal
        ref={modalRef}
        className="dialog-modal"
        isOpen={isOpen}
        aria-label="로그인"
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
          <h2><span aria-hidden="true">🌱</span> MarketOn 로그인</h2>
          <LoginPanel />
        </div>
      </IonModal>
    </LoginModalContext.Provider>
  )
}

export const useLoginModal = (): OpenLogin => {
  const openLogin = useContext(LoginModalContext)
  if (!openLogin) {
    throw new Error('useLoginModal must be used within a LoginModalProvider')
  }
  return openLogin
}
