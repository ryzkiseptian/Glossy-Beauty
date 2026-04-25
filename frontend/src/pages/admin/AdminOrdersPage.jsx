import { useQuery } from '@tanstack/react-query'
import { getPesanan } from '../../services/checkout'
import Badge from '../../components/ui/Badge'

const formatRp = (value) => `Rp ${Number(value || 0).toLocaleString('id-ID')}`
const ADMIN_BADGE_CLASS = 'rounded-md px-2 py-1 text-[10px] font-medium tracking-normal'

export default function AdminOrdersPage() {
  const { data = [], isLoading } = useQuery({
    queryKey: ['admin-orders'],
    queryFn: getPesanan,
  })

  const rows = isLoading ? Array.from({ length: 5 }, (_, index) => ({ id_pesanan: index })) : data.slice(0, 8)

  return (
    <section className="admin-page">
      <div className="admin-page-header">
        <div>
          <p className="admin-page-kicker">Order tracking</p>
          <h2 className="admin-page-title">Recent orders</h2>
        </div>
        <span className="admin-page-meta">{rows.length} order</span>
      </div>

      <div className="admin-table-shell">
        <div className="admin-table-head md:grid-cols-[1.1fr_1fr_0.8fr_0.8fr]">
          <span className="admin-table-label">Order</span>
          <span className="admin-table-label">Customer</span>
          <span className="admin-table-label">Status</span>
          <span className="admin-table-label">Total</span>
        </div>

        <div className="admin-table-body">
          {rows.map((order, index) => (
            <div key={order.id_pesanan ?? index} className="grid gap-3 px-4 py-3 md:grid-cols-[1.1fr_1fr_0.8fr_0.8fr] md:items-center">
              <div>
                <p className="admin-mobile-label">Order</p>
                <p className="admin-row-title">{isLoading ? 'Loading...' : order.kode_pesanan}</p>
              </div>
              <div>
                <p className="admin-mobile-label">Customer</p>
                <p className="admin-row-value">{isLoading ? '...' : order.nama_customer}</p>
              </div>
              <div>
                <p className="admin-mobile-label">Status</p>
                <Badge variant="soft" className={ADMIN_BADGE_CLASS}>{isLoading ? '...' : order.status_pesanan}</Badge>
              </div>
              <div>
                <p className="admin-mobile-label">Total</p>
                <p className="admin-row-title">{isLoading ? '...' : formatRp(order.total_harga)}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
