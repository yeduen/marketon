import React from 'react'
import { IonApp, setupIonicReact } from '@ionic/react'
import { Route, Routes, Navigate, useLocation } from 'react-router-dom'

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
import { PaymentFailPage, PaymentSuccessPage } from '@/pages/PaymentResultPage'
import OrdersPage from '@/pages/OrdersPage'
import SellerHomePage from '@/pages/SellerHomePage'
import SellerOrdersPage from '@/pages/SellerOrdersPage'
import SellerShippingPage from '@/pages/SellerShippingPage'
import SellerSettlementPage from '@/pages/SellerSettlementPage'
import ComingSoonPage from '@/pages/ComingSoonPage'
import AdminPage from '@/pages/AdminPage'
import AdminSettlementPage from '@/pages/AdminSettlementPage'
import DashboardPage from '@/pages/DashboardPage'
import TestApiPage from '@/pages/TestApiPage'
import TestProductsPage from '@/pages/TestProductsPage'

import { canSell, isAdmin } from '@/utils/roles'

// Styles are imported in main.tsx

setupIonicReact()

/** 판매자 센터로 옮기기 전의 주소. 즐겨찾기가 끊기지 않게 함 */
const MovedTo: React.FC<{ path: string }> = ({ path }) => <Navigate to={path + useLocation().search} replace />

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
          <Route path="/checkout/success" element={<ProtectedRoute component={PaymentSuccessPage} />} />
          <Route path="/checkout/fail" element={<ProtectedRoute component={PaymentFailPage} />} />
          <Route path="/orders" element={<ProtectedRoute component={OrdersPage} />} />
          <Route path="/admin" element={<ProtectedRoute component={AdminPage} allow={isAdmin} />} />
          <Route path="/admin/settlements" element={<ProtectedRoute component={AdminSettlementPage} allow={isAdmin} />} />
          <Route path="/products/:id/edit" element={<ProtectedRoute component={ProductFormPage} />} />

          {/* 판매자 센터 (판매자와 관리자만) */}
          <Route path="/seller" element={<ProtectedRoute component={SellerHomePage} allow={canSell} />} />
          <Route path="/seller/orders" element={<ProtectedRoute component={SellerOrdersPage} allow={canSell} />} />
          <Route path="/seller/products" element={<ProtectedRoute component={ProductManagePage} allow={canSell} />} />
          <Route path="/seller/products/new" element={<ProtectedRoute component={ProductFormPage} allow={canSell} />} />
          <Route path="/seller/shipping" element={<ProtectedRoute component={SellerShippingPage} allow={canSell} />} />
          <Route path="/seller/settlement" element={<ProtectedRoute component={SellerSettlementPage} allow={canSell} />} />
          <Route path="/orders/received" element={<MovedTo path="/seller/orders" />} />
          <Route path="/products/manage" element={<MovedTo path="/seller/products" />} />
          <Route path="/products/new" element={<MovedTo path="/seller/products/new" />} />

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
