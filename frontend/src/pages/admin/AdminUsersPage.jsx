import { useQuery } from '@tanstack/react-query'
import { getAdminUsers } from '../../services/admin'
import Badge from '../../components/ui/Badge'

const ADMIN_BADGE_CLASS = 'rounded-md px-2 py-1 text-[10px] font-medium tracking-normal'

export default function AdminUsersPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['admin-users'],
    queryFn: () => getAdminUsers({ per_page: 12 }),
  })

  const users = data?.data || []
  const rows = isLoading ? Array.from({ length: 5 }, (_, index) => ({ id: index })) : users

  return (
    <section className="admin-page">
      <div className="admin-page-header">
        <div>
          <p className="admin-page-kicker">Access control</p>
          <h2 className="admin-page-title">User management</h2>
        </div>
        <span className="admin-page-meta">{rows.length} user</span>
      </div>

      <div className="admin-table-shell">
        <div className="admin-table-head md:grid-cols-[1.2fr_1.3fr_0.7fr]">
          <span className="admin-table-label">Nama</span>
          <span className="admin-table-label">Email</span>
          <span className="admin-table-label">Role</span>
        </div>

        <div className="admin-table-body">
          {rows.map((user, index) => (
            <div key={user.id ?? index} className="grid gap-3 px-4 py-3 md:grid-cols-[1.2fr_1.3fr_0.7fr] md:items-center">
              <div>
                <p className="admin-mobile-label">Nama</p>
                <p className="admin-row-title">{isLoading ? 'Loading...' : user.name}</p>
              </div>
              <div>
                <p className="admin-mobile-label">Email</p>
                <p className="admin-row-value break-all">{isLoading ? '...' : user.email}</p>
              </div>
              <div>
                <p className="admin-mobile-label">Role</p>
                <Badge variant={user.role === 'admin' ? 'neutral' : 'soft'} className={`${ADMIN_BADGE_CLASS} capitalize`}>
                  {isLoading ? '...' : user.role}
                </Badge>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
