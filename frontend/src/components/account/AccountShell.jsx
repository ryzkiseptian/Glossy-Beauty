import { Link, useLocation } from 'react-router-dom'
import { LogOut, Package, User } from 'lucide-react'
import PageContainer from '../ui/PageContainer'
import Badge from '../ui/Badge'
import Button from '../ui/Button'

const NAV_ITEMS = [
  { to: '/profil', label: 'Profil Saya', icon: User },
  { to: '/pesanan', label: 'Pesanan Saya', icon: Package },
]

function getInitials(name) {
  return (name || 'GB')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('')
}

export default function AccountShell({
  user,
  title,
  description,
  eyebrow = 'Akun',
  actions = null,
  children,
  onLogout,
}) {
  const location = useLocation()
  const displayName = user?.nama || user?.name || 'Member Glossy'
  const roleLabel = user?.role === 'admin' ? 'Akun admin' : 'Member Glossy'

  return (
    <div className="min-h-screen bg-[linear-gradient(180deg,#fcf8f7_0%,#fffdfc_34%,#f3ecea_100%)] pb-16 pt-8">
      <PageContainer>
        <div className="panel-shell mb-7 px-6 py-7 sm:px-8">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="eyebrow">{eyebrow}</p>
              <h1 className="heading-page mt-3 max-w-3xl">{title}</h1>
              <p className="body-muted mt-4 max-w-2xl">{description}</p>
            </div>
            {actions ? <div className="max-sm:w-full">{actions}</div> : null}
          </div>
        </div>

        <div className="grid gap-7 lg:grid-cols-[18rem_minmax(0,1fr)]">
          <aside className="space-y-4">
            <div className="overflow-hidden rounded-[1.75rem] border border-surface-200 bg-white shadow-soft">
              <div className="bg-[linear-gradient(135deg,#f8f2f3_0%,#ffffff_70%)] px-5 py-5">
                <div className="flex items-center gap-4">
                  {user?.foto_profil || user?.avatar ? (
                    <img
                      src={user.foto_profil || user.avatar}
                      alt={displayName}
                      className="h-16 w-16 rounded-full border border-white object-cover shadow-[0_12px_28px_rgba(180,84,108,0.16)]"
                    />
                  ) : (
                    <div className="flex h-16 w-16 items-center justify-center rounded-full bg-brand-500 text-lg font-bold text-white shadow-[0_16px_30px_rgba(180,84,108,0.22)]">
                      {getInitials(displayName)}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-lg font-bold text-ink-900">{displayName}</p>
                    <p className="mt-1 truncate text-sm text-ink-600">{user?.email || '-'}</p>
                    <Badge variant="neutral" className="mt-3">
                      {roleLabel}
                    </Badge>
                  </div>
                </div>
              </div>

              <div className="space-y-2 px-4 py-4">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon
                  const active = location.pathname === item.to

                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      className={`flex items-center gap-3 rounded-[1.1rem] px-4 py-3 text-sm font-semibold transition ${
                        active
                          ? 'bg-surface-100 text-brand-600'
                          : 'text-ink-700 hover:bg-surface-50 hover:text-brand-600'
                      }`}
                    >
                      <Icon size={16} />
                      <span>{item.label}</span>
                    </Link>
                  )
                })}

                <Button
                  variant="ghost"
                  className="w-full justify-start rounded-[1.1rem] px-4 text-brand-600 hover:bg-surface-50 hover:text-brand-700"
                  iconLeft={<LogOut size={16} />}
                  onClick={onLogout}
                >
                  Keluar
                </Button>
              </div>
            </div>
          </aside>

          <div>{children}</div>
        </div>
      </PageContainer>
    </div>
  )
}
