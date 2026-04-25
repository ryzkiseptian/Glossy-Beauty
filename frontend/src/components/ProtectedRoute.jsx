// FILE: src/components/ProtectedRoute.jsx

import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuthStore } from '../store/authStore'
import { PageLoader } from './ui/PageState'

export default function ProtectedRoute({ allowedRoles = null }) {
  const hydrated = useAuthStore(s => s.hydrated)
  const token    = useAuthStore(s => s.token)
  const user     = useAuthStore(s => s.user)
  const location = useLocation()

  if (!hydrated) {
    return <PageLoader label="Memeriksa sesi akun..." />
  }

  if (!token) {
    // Simpan halaman yang dituju, supaya setelah login bisa redirect balik
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  if (allowedRoles && !allowedRoles.includes(user?.role)) {
    return <Navigate to={user?.role === 'admin' ? '/admin/dashboard' : '/'} replace />
  }

  return <Outlet />
}
