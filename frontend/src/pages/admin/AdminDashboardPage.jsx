import { useQuery } from '@tanstack/react-query'
import Badge from '../../components/ui/Badge'
import { getAdminDashboard } from '../../services/admin'
import { cn } from '../../utils/cn'

const ADMIN_BADGE_CLASS = 'rounded-md px-2 py-1 text-[10px] font-medium tracking-normal'

const STAT_ITEMS = [
  { key: 'users', label: 'Total akun' },
  { key: 'admins', label: 'Akun admin' },
  { key: 'products', label: 'Produk aktif' },
  { key: 'orders', label: 'Total pesanan' },
]

function formatRoleLabel(role) {
  return role === 'admin' ? 'Admin' : 'Member'
}

export default function AdminDashboardPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['admin-dashboard'],
    queryFn: getAdminDashboard,
  })

  const stats = data?.stats || {}
  const recentUsers = data?.recent_users || []
  const recentOrders = data?.recent_orders || []

  return (
    <section className="admin-page">
      <div>
        <p className="admin-page-kicker">Ringkasan</p>
        <h2 className="admin-page-title">Dashboard admin</h2>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {STAT_ITEMS.map(({ key, label }) => (
          <StatBox key={key} label={label} value={isLoading ? '...' : stats[key] ?? 0} />
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-[0.95fr_1.05fr]">
        <div className="admin-panel-clean">
          <div className="flex items-center justify-between gap-3 border-b border-surface-200 px-4 py-3">
            <div>
              <p className="text-sm font-semibold text-ink-900">Akun terbaru</p>
              <p className="text-xs text-ink-500">Lihat siapa saja yang baru masuk.</p>
            </div>
            <span className="text-xs text-ink-500">{recentUsers.length} data</span>
          </div>

          <div className="divide-y divide-surface-200">
            {(isLoading ? Array.from({ length: 5 }, (_, index) => ({ id: index })) : recentUsers).map((user, index) => (
              <div key={user.id ?? index} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="admin-row-title truncate">{isLoading ? 'Memuat...' : user.name}</p>
                  <p className="admin-row-subtitle truncate">{isLoading ? '...' : user.email}</p>
                </div>
                <Badge variant={user.role === 'admin' ? 'neutral' : 'soft'} className={`${ADMIN_BADGE_CLASS} capitalize`}>
                  {isLoading ? '...' : formatRoleLabel(user.role)}
                </Badge>
              </div>
            ))}
          </div>
        </div>

        <div className="admin-panel-clean">
          <div className="flex items-center justify-between gap-3 border-b border-surface-200 px-4 py-3">
            <div>
              <p className="text-sm font-semibold text-ink-900">Pesanan terbaru</p>
              <p className="text-xs text-ink-500">Pantau pesanan yang baru masuk.</p>
            </div>
            <span className="text-xs text-ink-500">{recentOrders.length} data</span>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-surface-50">
                <tr>
                  <th className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-500">Pesanan</th>
                  <th className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-500">Pembeli</th>
                  <th className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-500">Status</th>
                  <th className="px-4 py-3 text-right text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-500">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-200">
                {(isLoading ? Array.from({ length: 4 }, (_, index) => ({ id: index })) : recentOrders.slice(0, 6)).map((order, index) => (
                  <tr key={order.id ?? index}>
                    <td className="px-4 py-3 text-sm font-medium text-ink-900">
                      {isLoading ? 'Memuat...' : order.order_number}
                    </td>
                    <td className="px-4 py-3 text-sm text-ink-600">{isLoading ? '...' : order.customer_name}</td>
                    <td className="px-4 py-3">
                      <span
                        className={cn(
                          'inline-flex rounded-md border px-2 py-1 text-[10px] font-medium',
                          isLoading
                            ? 'border-surface-200 text-ink-500'
                            : 'border-surface-200 bg-surface-50 text-ink-700'
                        )}
                      >
                        {isLoading ? '...' : order.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right text-sm font-medium text-ink-900">
                      {isLoading ? '...' : `Rp ${Number(order.total || 0).toLocaleString('id-ID')}`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  )
}

function StatBox({ label, value }) {
  return (
    <div className="admin-stat-box">
      <p className="admin-stat-label">{label}</p>
      <p className="admin-stat-value">{value}</p>
    </div>
  )
}
