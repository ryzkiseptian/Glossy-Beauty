import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  Archive,
  ClipboardCheck,
  ReceiptText,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  ShoppingBag,
  TrendingUp,
  Tags,
  Truck,
  User,
  Users,
  X,
} from 'lucide-react'
import { useState } from 'react'
import toast from 'react-hot-toast'
import { useAuthStore } from '../../store/authStore'
import { cn } from '../../utils/cn'
import { logout as apiLogout } from '../../services/auth'
import Button from '../ui/Button'
import BrandLogo from '../ui/BrandLogo'
import { ADMIN_SUBTLE_BUTTON_CLASS } from './AdminPrimitives'

const MENU = [
  { label: 'Ringkasan', href: '/admin/dashboard', icon: LayoutDashboard },
  { label: 'Produk', href: '/admin/products', icon: Package },
  { label: 'Inventory', href: '/admin/inventory', icon: Archive },
  { label: 'Stock opname', href: '/admin/stock-opnames', icon: ClipboardCheck },
  { label: 'Laporan profit', href: '/admin/profit-report', icon: TrendingUp },
  { label: 'Supplier', href: '/admin/suppliers', icon: Truck },
  { label: 'Purchase order', href: '/admin/purchase-orders', icon: ReceiptText },
  { label: 'Kategori & brand', href: '/admin/catalog', icon: Tags },
  { label: 'Pesanan', href: '/admin/orders', icon: ShoppingBag },
  { label: 'Profil', href: '/admin/profile', icon: User },
  { label: 'Kelola user', href: '/admin/users', icon: Users, adminOnly: true },
]

function formatRoleLabel(role) {
  return role === 'admin' ? 'Admin' : 'Member'
}

export default function AdminLayout() {
  const user = useAuthStore((s) => s.user)
  const logout = useAuthStore((s) => s.logout)
  const location = useLocation()
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)
  const displayName = user?.nama || user?.name || 'Admin'
  const firstName = displayName.split(' ')[0] || 'Admin'

  const visibleMenu = MENU.filter((item) => !item.adminOnly || user?.role === 'admin')

  const handleLogout = async () => {
    try {
      await apiLogout()
    } catch (error) {
      console.error('[AdminLayout][logout]', error)
    }

    logout()
    navigate('/login')
    toast.success('Berhasil keluar')
  }

  return (
    <div className="min-h-screen bg-surface-50 px-4 py-4 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-app">
        <div className="mb-3 flex items-center justify-between xl:hidden">
          <Link to="/admin/dashboard" className="flex items-center gap-3">
            <div className="rounded-lg border border-surface-200 bg-white px-3 py-2">
              <BrandLogo size="sm" className="h-9" />
            </div>
          </Link>

          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-surface-200 bg-white text-ink-700"
          >
            <Menu size={18} />
          </button>
        </div>

        <div className="grid gap-4 xl:grid-cols-[240px_minmax(0,1fr)]">
          <aside className="hidden h-fit rounded-lg border border-surface-200 bg-white p-4 xl:flex xl:flex-col xl:gap-4">
            <AdminSidebarContent
              user={user}
              displayName={displayName}
              visibleMenu={visibleMenu}
              location={location}
              onLogout={handleLogout}
            />
          </aside>

          <section className="overflow-hidden rounded-lg border border-surface-200 bg-white">
            <div className="border-b border-surface-200 px-5 py-4 sm:px-6">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-500">Panel admin</p>
                  <h1 className="mt-1 text-2xl font-semibold text-ink-900">
                    Halo, {firstName}
                  </h1>
                  <p className="mt-1 text-sm text-ink-500">
                    Kelola produk, pesanan, dan akun dari satu tempat yang lebih ringkas.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <span className="inline-flex rounded-md border border-surface-200 bg-surface-50 px-2.5 py-1 text-xs font-medium text-ink-600">
                    {user?.role === 'admin' ? 'Mode admin' : 'Mode member'}
                  </span>
                  <Button as={Link} to="/" variant="outline" size="sm" className={ADMIN_SUBTLE_BUTTON_CLASS}>
                    Lihat toko
                  </Button>
                </div>
              </div>
            </div>

            <div className="p-5 sm:p-6">
              <Outlet />
            </div>
          </section>
        </div>
      </div>

      {menuOpen && (
        <>
          <div className="fixed inset-0 z-40 bg-ink-900/30 xl:hidden" onClick={() => setMenuOpen(false)} />
          <aside className="fixed inset-y-0 left-0 z-50 w-[88vw] max-w-sm border-r border-surface-200 bg-white p-4 xl:hidden">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="rounded-lg border border-surface-200 bg-white px-3 py-2">
                  <BrandLogo size="sm" className="h-9" />
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-surface-200 bg-white text-ink-700"
              >
                <X size={18} />
              </button>
            </div>

            <AdminSidebarContent
              user={user}
              displayName={displayName}
              visibleMenu={visibleMenu}
              location={location}
              onLogout={handleLogout}
              onNavigate={() => setMenuOpen(false)}
            />
          </aside>
        </>
      )}
    </div>
  )
}

function AdminSidebarContent({ user, displayName, visibleMenu, location, onLogout, onNavigate = () => {} }) {
  return (
    <>
      <Link to="/admin/dashboard" onClick={onNavigate} className="flex items-center gap-3">
        <div className="rounded-lg border border-surface-200 bg-white px-3 py-2">
          <BrandLogo size="md" className="h-10" />
        </div>
      </Link>

      <div className="rounded-lg border border-surface-200 bg-surface-50 p-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-ink-900 text-sm font-semibold text-white">
            {(displayName || 'A').charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-ink-900">{displayName || 'Admin'}</p>
            <p className="truncate text-xs text-ink-500">{formatRoleLabel(user?.role)}</p>
          </div>
        </div>
      </div>

      <nav className="flex flex-col gap-1">
        {visibleMenu.map((item) => {
          const Icon = item.icon
          const active = location.pathname === item.href

          return (
            <Link
              key={item.href}
              to={item.href}
              onClick={onNavigate}
              className={cn(
                'flex items-center gap-3 rounded-lg border px-3 py-2.5 text-sm font-medium transition',
                active
                  ? 'border-brand-200 bg-brand-50 text-brand-600'
                  : 'border-transparent text-ink-700 hover:border-surface-200 hover:bg-surface-50 hover:text-ink-900'
              )}
            >
              <Icon size={16} />
              <span>{item.label}</span>
            </Link>
          )
        })}
      </nav>

      <Button
        onClick={onLogout}
        variant="outline"
        size="sm"
        className={`mt-5 w-full justify-center ${ADMIN_SUBTLE_BUTTON_CLASS}`}
        iconLeft={<LogOut size={16} />}
      >
        Keluar
      </Button>
    </>
  )
}
