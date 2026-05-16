import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard,
  Menu,
  Search,
  ShoppingBag,
  User,
  X,
} from 'lucide-react'
import { useAuthStore } from '../../store/authStore'
import { useCartStore } from '../../store/cartStore'
import { logout } from '../../services/auth'
import { FEATURED_BRANDS, QUICK_NAV_LINKS, SITE_CATEGORIES } from './siteContent'
import { cn } from '../../utils/cn'
import BrandLogo from '../ui/BrandLogo'

export default function Navbar() {
  const location = useLocation()
  const navigate = useNavigate()
  const cartCount = useCartStore((state) => state.count)
  const hydrated = useAuthStore((state) => state.hydrated)
  const user = useAuthStore((state) => state.user)
  const clearAuth = useAuthStore((state) => state.logout)
  const [query, setQuery] = useState('')
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false)

  const quickLinks = useMemo(() => {
    const base = [...QUICK_NAV_LINKS]

    if (!user) {
      return base.filter((item) => item.href !== '/pesanan')
    }

    if (user.role === 'admin') {
      base.push({ label: 'Admin', href: '/admin/dashboard' })
    }

    return base
  }, [user])

  useEffect(() => {
    document.body.style.overflow = mobileMenuOpen ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [mobileMenuOpen])

  const closeMobileUi = () => {
    setMobileMenuOpen(false)
    setMobileSearchOpen(false)
  }

  const handleSearch = (event) => {
    event.preventDefault()
    const value = query.trim()
    if (!value) return
    navigate(`/katalog?q=${encodeURIComponent(value)}`)
    setQuery('')
    closeMobileUi()
  }

  const handleLogout = async () => {
    try {
      await logout()
    } catch (error) {
      console.error('[Navbar][logout]', error)
    }

    clearAuth()
    navigate('/')
  }

  const isActive = (href) => {
    if (href === '/') return location.pathname === '/'
    return location.pathname === href
  }

  return (
    <>
      <div className="bg-brand-500">
        <div className="mx-auto flex max-w-app items-center justify-between gap-4 px-4 py-2 text-white sm:px-6 lg:px-8">
          <p className="text-xs font-semibold sm:text-sm">
            Good makeup hits different. Especially when it feels like you.
          </p>
          <div className="hidden items-center gap-4 text-xs font-medium text-white/90 lg:flex">
            <Link to="/katalog" className="transition hover:text-white">Lihat katalog</Link>
            <Link to="/checkout" className="transition hover:text-white">Lanjut checkout</Link>
          </div>
        </div>
      </div>

      <header className="sticky top-0 z-[100] border-b border-surface-200/90 bg-surface-50/95 shadow-soft backdrop-blur">
        <div className="mx-auto max-w-app px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-4 py-4">
            <Link to="/" className="flex items-center gap-3 text-decoration-none">
              <BrandLogo size="md" className="h-14 sm:h-16" />
            </Link>

            <div className="hidden flex-1 lg:block">
              <SearchForm query={query} setQuery={setQuery} onSubmit={handleSearch} />
            </div>

            <nav className="ml-auto hidden items-center gap-2 lg:flex">
              {quickLinks.slice(0, 3).map((item) => (
                <Link
                  key={item.href}
                  to={item.href}
                  className={cn(
                    'rounded-full px-4 py-2 text-sm font-semibold transition',
                    isActive(item.href)
                      ? 'bg-surface-100 text-brand-600'
                      : 'text-ink-700 hover:bg-surface-100 hover:text-brand-600'
                  )}
                >
                  {item.label}
                </Link>
              ))}
            </nav>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setMobileSearchOpen((value) => !value)}
                className="flex h-11 w-11 items-center justify-center rounded-full border border-surface-200 bg-surface-50 text-brand-600 lg:hidden"
              >
                <Search size={18} />
              </button>

              <Link
                to="/keranjang"
                className="relative flex h-11 w-11 items-center justify-center rounded-full border border-surface-200 bg-surface-50 text-brand-600 transition hover:border-brand-200 hover:bg-white"
              >
                <ShoppingBag size={18} />
                {cartCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex min-h-[1.2rem] min-w-[1.2rem] items-center justify-center rounded-full bg-brand-500 px-1 text-[10px] font-bold text-white">
                    {cartCount}
                  </span>
                )}
              </Link>

              {hydrated && user ? (
                <div className="hidden items-center gap-2 rounded-full border border-surface-200 bg-white px-2 py-1.5 lg:flex">
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-500 text-sm font-bold text-white">
                    {user.name?.[0]?.toUpperCase() || 'U'}
                  </div>
                  <div className="pr-2">
                    <p className="text-sm font-bold text-ink-900">
                      {user.name?.split(' ')[0] || 'Pengguna'}
                    </p>
                    <p className="text-xs text-ink-500">
                      {user.role === 'admin' ? 'Mode admin' : 'Member'}
                    </p>
                  </div>
                  {user.role === 'admin' && (
                    <Link
                      to="/admin/dashboard"
                      className="inline-flex items-center gap-2 rounded-full bg-surface-100 px-3 py-2 text-xs font-semibold text-brand-600"
                    >
                      <LayoutDashboard size={14} />
                      Admin
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="rounded-full border border-surface-200 px-3 py-2 text-xs font-semibold text-ink-700 transition hover:border-brand-200 hover:bg-surface-50 hover:text-brand-600"
                  >
                    Keluar
                  </button>
                </div>
              ) : hydrated ? (
                <Link
                  to="/login"
                  className="hidden items-center gap-2 rounded-full bg-brand-500 px-5 py-3 text-sm font-semibold text-white shadow-[0_14px_28px_rgba(180,84,108,0.2)] transition hover:bg-brand-600 lg:inline-flex"
                >
                  <User size={16} />
                  Masuk
                </Link>
              ) : (
                <div className="hidden h-[3.125rem] w-[7.5rem] rounded-full border border-surface-200 bg-white/80 lg:block" />
              )}

              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="flex h-11 w-11 items-center justify-center rounded-full border border-surface-200 bg-white text-ink-700 lg:hidden"
              >
                <Menu size={18} />
              </button>
            </div>
          </div>

          {mobileSearchOpen && (
            <div className="pb-4 lg:hidden">
              <SearchForm query={query} setQuery={setQuery} onSubmit={handleSearch} />
            </div>
          )}

          <div className="hidden border-t border-surface-200 py-4 lg:flex lg:flex-wrap lg:items-center lg:gap-2">
            <div className="flex flex-wrap gap-2">
              {SITE_CATEGORIES.map((item) => (
                <Link
                  key={item.id}
                  to={item.href}
                  className={cn(
                    'rounded-full border px-4 py-2 text-sm font-semibold transition',
                    location.pathname + location.search === item.href
                      ? 'border-brand-200 bg-surface-100 text-brand-600'
                      : 'border-surface-200 bg-white text-ink-700 hover:border-brand-200 hover:bg-surface-50 hover:text-brand-600'
                  )}
                >
                  {item.label}
                </Link>
              ))}
            </div>

            <div className="ml-auto flex flex-wrap gap-2">
              {FEATURED_BRANDS.slice(0, 5).map((brand) => (
                <Link
                  key={brand.label}
                  to={brand.href}
                  className="rounded-full bg-surface-100 px-3 py-2 text-xs font-semibold text-brand-600 transition hover:bg-white"
                >
                  {brand.label}
                </Link>
              ))}
            </div>
          </div>
        </div>
      </header>

      {mobileMenuOpen && (
        <>
          <div
            className="fixed inset-0 z-[190] bg-ink-900/40 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="fixed right-0 top-0 z-[200] flex h-screen w-[86vw] max-w-sm flex-col overflow-hidden bg-white shadow-[-20px_0_40px_rgba(43,37,39,0.18)]">
            <div className="flex items-center justify-between border-b border-surface-200 bg-[linear-gradient(135deg,#fcf8f7,#fffdfc)] px-5 py-5">
              <div className="rounded-[1.25rem] bg-white px-3 py-2 shadow-soft">
                <BrandLogo size="sm" className="h-12" />
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-ink-700 shadow-soft"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-5">
              {hydrated && user ? (
                <div className="mb-6 rounded-[1.5rem] border border-surface-200 bg-surface-50 p-4">
                  <p className="text-sm font-bold text-ink-900">{user.name}</p>
                  <p className="mt-1 text-xs text-ink-500">{user.email}</p>
                </div>
              ) : hydrated ? (
                <Link
                  to="/login"
                  className="mb-6 inline-flex w-full items-center justify-center gap-2 rounded-full bg-brand-500 px-5 py-3 text-sm font-semibold text-white transition hover:bg-brand-600"
                >
                  <User size={16} />
                  Masuk
                </Link>
              ) : (
                <div className="mb-6 h-12 rounded-full bg-surface-100" />
              )}

              <DrawerSection title="Menu Cepat">
                {quickLinks.map((item) => (
                <Link
                  key={item.href}
                  to={item.href}
                  onClick={closeMobileUi}
                  className="block rounded-2xl border border-surface-200 px-4 py-3 text-sm font-semibold text-ink-900"
                >
                  {item.label}
                  </Link>
                ))}
              </DrawerSection>

              <DrawerSection title="Kategori Pilihan">
                <div className="flex flex-wrap gap-2">
                  {SITE_CATEGORIES.map((item) => (
                    <Link
                      key={item.id}
                      to={item.href}
                      onClick={closeMobileUi}
                      className="rounded-full border border-surface-200 bg-surface-50 px-3 py-2 text-xs font-semibold text-brand-600"
                    >
                      {item.label}
                    </Link>
                  ))}
                </div>
              </DrawerSection>

              <DrawerSection title="Brand Favorit">
                <div className="flex flex-wrap gap-2">
                  {FEATURED_BRANDS.map((brand) => (
                    <Link
                      key={brand.label}
                      to={brand.href}
                      onClick={closeMobileUi}
                      className="rounded-full border border-surface-200 bg-white px-3 py-2 text-xs font-semibold text-ink-700"
                    >
                      {brand.label}
                    </Link>
                  ))}
                </div>
              </DrawerSection>
            </div>

            {hydrated && user && (
              <div className="border-t border-surface-200 px-5 py-4">
                {user.role === 'admin' && (
                  <Link
                    to="/admin/dashboard"
                    onClick={closeMobileUi}
                    className="mb-3 inline-flex w-full items-center justify-center gap-2 rounded-full bg-surface-100 px-5 py-3 text-sm font-semibold text-brand-600"
                  >
                    <LayoutDashboard size={16} />
                    Panel admin
                  </Link>
                )}
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full rounded-full border border-surface-200 px-5 py-3 text-sm font-semibold text-ink-700"
                >
                  Keluar
                </button>
              </div>
            )}
          </aside>
        </>
      )}
    </>
  )
}

function SearchForm({ query, setQuery, onSubmit }) {
  return (
    <form onSubmit={onSubmit} className="relative">
      <Search size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-brand-400" />
      <input
        type="text"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Cari cushion, lip, mascara, atau brand"
        className="w-full rounded-full border border-surface-200 bg-surface-50 py-3 pl-11 pr-28 text-sm text-ink-900 outline-none transition placeholder:text-ink-500 focus:border-brand-200 focus:ring-4 focus:ring-brand-100"
      />
      <button
        type="submit"
        className="absolute right-2 top-1/2 inline-flex -translate-y-1/2 items-center gap-2 rounded-full bg-brand-500 px-4 py-2 text-xs font-semibold text-white shadow-[0_12px_24px_rgba(180,84,108,0.18)] transition hover:bg-brand-600"
      >
        Cari
      </button>
    </form>
  )
}

function DrawerSection({ title, children }) {
  return (
    <div className="mb-6">
      <p className="mb-3 text-[11px] font-bold uppercase tracking-[0.28em] text-brand-400">
        {title}
      </p>
      <div className="space-y-2">{children}</div>
    </div>
  )
}
