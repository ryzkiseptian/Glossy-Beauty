import { Routes, Route } from 'react-router-dom'
import { lazy, Suspense } from 'react'
import Layout from './components/layout/Layout'
import ProtectedRoute from './components/ProtectedRoute'

// Lazy load semua pages — kalau file belum ada, hanya halaman itu yang error
// bukan seluruh app
const HomePage          = lazy(() => import('./pages/HomePage'))
const CatalogPage       = lazy(() => import('./pages/CatalogPage'))
const ProductDetailPage = lazy(() => import('./pages/ProductDetailPage'))
const CartPage          = lazy(() => import('./pages/CartPage'))
const CheckoutPage      = lazy(() => import('./pages/CheckoutPage'))
const OrderSuccessPage  = lazy(() => import('./pages/OrderSuccessPage'))
const LoginPage         = lazy(() => import('./pages/LoginPage'))
const RegisterPage      = lazy(() => import('./pages/RegisterPage'))
const ProfilePage       = lazy(() => import('./pages/ProfilePage'))
const OrdersPage        = lazy(() => import('./pages/OrdersPage'))
const AuthCallbackPage  = lazy(() => import('./pages/AuthCallbackPage'))

// Loading fallback
function PageLoader() {
  return (
    <div style={{
      minHeight: '60vh',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      flexDirection: 'column', gap: 12,
    }}>
      <div style={{
        width: 40, height: 40, borderRadius: '50%',
        border: '3px solid #FFE4EF',
        borderTopColor: '#E91E8C',
        animation: 'spin 0.8s linear infinite',
      }} />
      <p style={{ color: '#E91E8C', fontSize: 13, fontWeight: 600 }}>Loading...</p>
      <style>{`@keyframes spin { to { transform: rotate(360deg) } }`}</style>
    </div>
  )
}

// 404 fallback
function NotFound() {
  return (
    <div style={{ textAlign: 'center', padding: '80px 24px' }}>
      <p style={{ fontSize: 48 }}>🌸</p>
      <h2 style={{ color: '#E91E8C', fontSize: 24, marginBottom: 8 }}>Halaman tidak ditemukan</h2>
      <p style={{ color: '#8B7B8B', marginBottom: 24 }}>URL yang kamu tuju tidak ada.</p>
      <a href="/" style={{
        background: 'linear-gradient(135deg, #FF6B9D, #E91E8C)',
        color: 'white', padding: '10px 24px', borderRadius: 99,
        textDecoration: 'none', fontWeight: 700, fontSize: 14,
      }}>Kembali ke Home</a>
    </div>
  )
}

export default function App() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        {/* Auth pages (tanpa navbar) */}
        <Route path="/login"          element={<LoginPage />} />
        <Route path="/register"       element={<RegisterPage />} />
        <Route path="/auth/callback"  element={<AuthCallbackPage />} />

        {/* Main pages (dengan navbar) */}
        <Route element={<Layout />}>
          <Route path="/"               element={<HomePage />} />
          <Route path="/katalog"        element={<CatalogPage />} />
          <Route path="/produk/:slug"   element={<ProductDetailPage />} />

          {/* Protected */}
          <Route element={<ProtectedRoute />}>
            <Route path="/keranjang"      element={<CartPage />} />
            <Route path="/checkout"       element={<CheckoutPage />} />
            <Route path="/pesanan/:kode"  element={<OrderSuccessPage />} />
            <Route path="/pesanan"        element={<OrdersPage />} />
            <Route path="/profil"         element={<ProfilePage />} />
          </Route>
        </Route>

        {/* 404 */}
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  )
}