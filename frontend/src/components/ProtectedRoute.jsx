// FILE: src/components/ProtectedRoute.jsx

import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuthStore } from '../store/authStore'

export default function ProtectedRoute() {
  const token    = useAuthStore(s => s.token)
  const location = useLocation()

  if (!token) {
    // Simpan halaman yang dituju, supaya setelah login bisa redirect balik
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  return <Outlet />
}