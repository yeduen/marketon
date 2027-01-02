import React from 'react'
import { IonApp, setupIonicReact } from '@ionic/react'
import { Route, Routes, Navigate, useLocation } from 'react-router-dom'

// Context
import { AuthProvider } from '@/contexts/AuthContext'
import { CartProvider } from '@/contexts/CartContext'
import { CategoriesProvider } from '@/contexts/CategoriesContext'
import { LoginModalProvider } from '@/contexts/LoginModalContext'
import { NotificationsProvider } from '@/contexts/NotificationsContext'
import { WishesProvider } from '@/contexts/WishesContext'

// Components
import { ProtectedRoute } from '@/components/ProtectedRoute'
import ConsentDialog from '@/components/ConsentDialog'

// Pages
import HomePage from '@/pages/HomePage'
import LoginPage from '@/pages/LoginPage'
import SocialCallbackPage from '@/pages/SocialCallbackPage'
import ForgotPasswordPage from '@/pages/ForgotPasswordPage'
import ResetPasswordPage from '@/pages/ResetPasswordPage'
import AboutPage from '@/pages/AboutPage'
import SupportPage from '@/pages/SupportPage'
import TermsPage from '@/pages/TermsPage'
import PrivacyPage from '@/pages/PrivacyPage'
import ProductListPage from '@/pages/ProductListPage'
import ProductDetailPage from '@/pages/ProductDetailPage'
import ProductFormPage from '@/pages/ProductFormPage'
import ProductManagePage from '@/pages/ProductManagePage'
import CartPage from '@/pages/CartPage'
import CheckoutPage from '@/pages/CheckoutPage'
import { PaymentFailPage, PaymentSuccessPage } from '@/pages/PaymentResultPage'
import SellerHomePage from '@/pages/SellerHomePage'
import SellerOrdersPage from '@/pages/SellerOrdersPage'
import SellerPage from '@/pages/SellerPage'
import SellerStoriesPage from '@/pages/SellerStoriesPage'
import StoriesPage from '@/pages/StoriesPage'
import StoryFormPage from '@/pages/StoryFormPage'
import StoryPage from '@/pages/StoryPage'
import SellerShopPage from '@/pages/SellerShopPage'
import SellerShippingPage from '@/pages/SellerShippingPage'
import SellerQuestionsPage from '@/pages/SellerQuestionsPage'
import SellerReviewsPage from '@/pages/SellerReviewsPage'
import SellerSettlementPage from '@/pages/SellerSettlementPage'
import AdminPage from '@/pages/AdminPage'
import AdminEventsPage from '@/pages/AdminEventsPage'
import EventFormPage from '@/pages/EventFormPage'
import EventPage from '@/pages/EventPage'
import EventsPage from '@/pages/EventsPage'
import AdminInquiriesPage from '@/pages/AdminInquiriesPage'
import AdminSellersPage from '@/pages/AdminSellersPage'
import AdminSettlementPage from '@/pages/AdminSettlementPage'
import MyHomePage from '@/pages/MyHomePage'
import MyOrdersPage from '@/pages/MyOrdersPage'
import MyInquiriesPage from '@/pages/MyInquiriesPage'
import MyNotificationsPage from '@/pages/MyNotificationsPage'
import MyProfilePage from '@/pages/MyProfilePage'
import MyQuestionsPage from '@/pages/MyQuestionsPage'
import MyReviewsPage from '@/pages/MyReviewsPage'
import MyWishesPage from '@/pages/MyWishesPage'
import MyWithdrawPage from '@/pages/MyWithdrawPage'
import TestApiPage from '@/pages/TestApiPage'
import TestProductsPage from '@/pages/TestProductsPage'

import { canSell, isAdmin } from '@/utils/roles'

// Styles are imported in main.tsx

setupIonicReact()

/** 판매자 센터와 마이페이지로 옮기기 전의 주소. 즐겨찾기가 끊기지 않게 함 */
const MovedTo: React.FC<{ path: string }> = ({ path }) => <Navigate to={path + useLocation().search} replace />

const App: React.FC = () => {
  return (
    <IonApp>
      <AuthProvider>
        <CategoriesProvider>
        <CartProvider>
        <NotificationsProvider>
        <WishesProvider>
        <LoginModalProvider>
        <Routes>
          {/* Public Routes */}
          <Route path="/" element={<HomePage />} />
          <Route path="/login" element={<LoginPage key="login" mode="login" />} />
          <Route path="/register" element={<LoginPage key="register" mode="register" />} />
          <Route path="/password/forgot" element={<ForgotPasswordPage />} />
          <Route path="/password/reset" element={<ResetPasswordPage />} />
          <Route path="/auth/google/callback" element={<SocialCallbackPage key="google" provider="google" />} />
          <Route path="/auth/kakao/callback" element={<SocialCallbackPage key="kakao" provider="kakao" />} />
          <Route path="/products" element={<ProductListPage />} />
          <Route path="/products/:id" element={<ProductDetailPage />} />
          <Route path="/categories/:name" element={<ProductListPage />} />
          <Route path="/sellers/:id" element={<SellerPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/support" element={<SupportPage />} />
          <Route path="/terms" element={<TermsPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          
          {/* Protected Routes */}
          <Route path="/cart" element={<ProtectedRoute component={CartPage} />} />
          <Route path="/checkout" element={<ProtectedRoute component={CheckoutPage} />} />
          <Route path="/checkout/success" element={<ProtectedRoute component={PaymentSuccessPage} />} />
          <Route path="/checkout/fail" element={<ProtectedRoute component={PaymentFailPage} />} />
          <Route path="/admin" element={<ProtectedRoute component={AdminPage} allow={isAdmin} />} />
          <Route path="/admin/events" element={<ProtectedRoute component={AdminEventsPage} allow={isAdmin} />} />
          <Route path="/admin/events/new" element={<ProtectedRoute component={EventFormPage} allow={isAdmin} />} />
          <Route path="/admin/events/:id/edit" element={<ProtectedRoute component={EventFormPage} allow={isAdmin} />} />
          <Route path="/admin/inquiries" element={<ProtectedRoute component={AdminInquiriesPage} allow={isAdmin} />} />
          <Route path="/admin/sellers" element={<ProtectedRoute component={AdminSellersPage} allow={isAdmin} />} />
          <Route path="/admin/settlements" element={<ProtectedRoute component={AdminSettlementPage} allow={isAdmin} />} />
          <Route path="/products/:id/edit" element={<ProtectedRoute component={ProductFormPage} />} />

          <Route path="/events" element={<EventsPage />} />
          <Route path="/events/:id" element={<EventPage />} />
          <Route path="/farmers" element={<StoriesPage />} />
          <Route path="/farmers/:id" element={<StoryPage />} />

          {/* 마이페이지 */}
          <Route path="/my" element={<ProtectedRoute component={MyHomePage} />} />
          <Route path="/my/orders" element={<ProtectedRoute component={MyOrdersPage} />} />
          <Route path="/my/notifications" element={<ProtectedRoute component={MyNotificationsPage} />} />
          <Route path="/my/inquiries" element={<ProtectedRoute component={MyInquiriesPage} />} />
          <Route path="/my/questions" element={<ProtectedRoute component={MyQuestionsPage} />} />
          <Route path="/my/wishes" element={<ProtectedRoute component={MyWishesPage} />} />
          <Route path="/my/reviews" element={<ProtectedRoute component={MyReviewsPage} />} />
          <Route path="/my/profile" element={<ProtectedRoute component={MyProfilePage} />} />
          <Route path="/my/withdraw" element={<MyWithdrawPage />} />
          <Route path="/dashboard" element={<MovedTo path="/my" />} />
          <Route path="/orders" element={<MovedTo path="/my/orders" />} />
          <Route path="/profile" element={<MovedTo path="/my/profile" />} />

          {/* 판매자 센터 (판매자와 관리자만) */}
          <Route path="/seller" element={<ProtectedRoute component={SellerHomePage} allow={canSell} />} />
          <Route path="/seller/orders" element={<ProtectedRoute component={SellerOrdersPage} allow={canSell} />} />
          <Route path="/seller/products" element={<ProtectedRoute component={ProductManagePage} allow={canSell} />} />
          <Route path="/seller/products/new" element={<ProtectedRoute component={ProductFormPage} allow={canSell} />} />
          <Route path="/seller/questions" element={<ProtectedRoute component={SellerQuestionsPage} allow={canSell} />} />
          <Route path="/seller/reviews" element={<ProtectedRoute component={SellerReviewsPage} allow={canSell} />} />
          <Route path="/seller/stories" element={<ProtectedRoute component={SellerStoriesPage} allow={canSell} />} />
          <Route path="/seller/stories/new" element={<ProtectedRoute component={StoryFormPage} allow={canSell} />} />
          <Route path="/seller/stories/:id/edit" element={<ProtectedRoute component={StoryFormPage} allow={canSell} />} />
          <Route path="/seller/shop" element={<ProtectedRoute component={SellerShopPage} allow={canSell} />} />
          <Route path="/seller/shipping" element={<ProtectedRoute component={SellerShippingPage} allow={canSell} />} />
          <Route path="/seller/settlement" element={<ProtectedRoute component={SellerSettlementPage} allow={canSell} />} />
          <Route path="/orders/received" element={<MovedTo path="/seller/orders" />} />
          <Route path="/products/manage" element={<MovedTo path="/seller/products" />} />
          <Route path="/products/new" element={<MovedTo path="/seller/products/new" />} />

          {/* 예전 주소 */}
          <Route path="/wishlist" element={<MovedTo path="/my/wishes" />} />
          
          {/* API Test Routes */}
          {import.meta.env.DEV && <Route path="/test" element={<TestApiPage />} />}
          {import.meta.env.DEV && <Route path="/test/products" element={<TestProductsPage />} />}
          
          {/* Catch all - redirect to home */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <ConsentDialog />
        </LoginModalProvider>
        </WishesProvider>
        </NotificationsProvider>
        </CartProvider>
        </CategoriesProvider>
      </AuthProvider>
    </IonApp>
  )
}

export default App
