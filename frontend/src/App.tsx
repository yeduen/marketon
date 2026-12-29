import React from 'react'
import { IonApp, setupIonicReact } from '@ionic/react'
import { Route, Routes, Navigate } from 'react-router-dom'

// Context
import { AuthProvider } from '@/contexts/AuthContext'
import { CartProvider } from '@/contexts/CartContext'
import { CategoriesProvider } from '@/contexts/CategoriesContext'
import { LoginModalProvider } from '@/contexts/LoginModalContext'

// Components
import { ProtectedRoute } from '@/components/ProtectedRoute'

// Pages
import HomePage from '@/pages/HomePage'
import LoginPage from '@/pages/LoginPage'
import SocialCallbackPage from '@/pages/SocialCallbackPage'
import AboutPage from '@/pages/AboutPage'
import ProductListPage from '@/pages/ProductListPage'
import ProductDetailPage from '@/pages/ProductDetailPage'
import ProductFormPage from '@/pages/ProductFormPage'
import ProductManagePage from '@/pages/ProductManagePage'
import CartPage from '@/pages/CartPage'
import CheckoutPage from '@/pages/CheckoutPage'
import OrdersPage from '@/pages/OrdersPage'
import ComingSoonPage from '@/pages/ComingSoonPage'
import AdminPage from '@/pages/AdminPage'
import DashboardPage from '@/pages/DashboardPage'
import TestApiPage from '@/pages/TestApiPage'
import TestProductsPage from '@/pages/TestProductsPage'

import { canSell, isAdmin } from '@/utils/roles'

// Styles are imported in main.tsx

setupIonicReact()

const ReceivedOrdersPage: React.FC = () => <OrdersPage received />

const App: React.FC = () => {
  return (
    <IonApp>
      <AuthProvider>
        <CategoriesProvider>
        <CartProvider>
        <LoginModalProvider>
        <Routes>
          {/* Public Routes */}
          <Route path="/" element={<HomePage />} />
          <Route path="/login" element={<LoginPage key="login" mode="login" />} />
          <Route path="/register" element={<LoginPage key="register" mode="register" />} />
          <Route path="/auth/google/callback" element={<SocialCallbackPage key="google" provider="google" />} />
          <Route path="/auth/kakao/callback" element={<SocialCallbackPage key="kakao" provider="kakao" />} />
          <Route path="/products" element={<ProductListPage />} />
          <Route path="/products/:id" element={<ProductDetailPage />} />
          <Route path="/categories/:name" element={<ProductListPage />} />
          <Route path="/about" element={<AboutPage />} />
          
          {/* Protected Routes */}
          <Route path="/dashboard" element={<ProtectedRoute component={DashboardPage} />} />
          <Route path="/cart" element={<ProtectedRoute component={CartPage} />} />
          <Route path="/checkout" element={<ProtectedRoute component={CheckoutPage} />} />
          <Route path="/orders" element={<ProtectedRoute key="mine" component={OrdersPage} />} />
          <Route path="/orders/received" element={<ProtectedRoute key="received" component={ReceivedOrdersPage} allow={canSell} />} />
          <Route path="/admin" element={<ProtectedRoute component={AdminPage} allow={isAdmin} />} />
          <Route path="/products/manage" element={<ProtectedRoute component={ProductManagePage} allow={canSell} />} />
          <Route path="/products/new" element={<ProtectedRoute component={ProductFormPage} allow={canSell} />} />
          <Route path="/products/:id/edit" element={<ProtectedRoute component={ProductFormPage} />} />

          {/* 아직 옮기지 않은 화면 */}
          <Route path="/wishlist" element={<ComingSoonPage title="찜한 상품" />} />
          <Route path="/profile" element={<ComingSoonPage title="내 정보" />} />
          <Route path="/farmers" element={<ComingSoonPage title="농부스토리" />} />
          <Route path="/events" element={<ComingSoonPage title="이벤트" />} />
          <Route path="/support" element={<ComingSoonPage title="고객지원" />} />
          
          {/* API Test Routes */}
          <Route path="/test" element={<TestApiPage />} />
          <Route path="/test/products" element={<TestProductsPage />} />
          
          {/* Catch all - redirect to home */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        </LoginModalProvider>
        </CartProvider>
        </CategoriesProvider>
      </AuthProvider>
    </IonApp>
  )
}

export default App
