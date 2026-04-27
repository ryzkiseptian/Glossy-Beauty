import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuthStore } from '../store/authStore'
import { PageLoader } from './ui/PageState'

export default function ProtectedRoute({ allowedRoles = null }) {
  const hydrated = useAuthStore(s => s.hydrated)
  const user     = useAuthStore(s => s.user)
  const location = useLocation()

  if (!hydrated) {
    return <PageLoader label="Memeriksa sesi akun..." />
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  if (allowedRoles && !allowedRoles.includes(user?.role)) {
    return <Navigate to={user?.role === 'admin' ? '/admin/dashboard' : '/'} replace />
  }

  return <Outlet />
}
