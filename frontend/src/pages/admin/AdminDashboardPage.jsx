import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  BadgeDollarSign,
  Boxes,
  ClipboardList,
  Package,
  ShoppingBag,
  Truck,
} from 'lucide-react'
import { getAdminDashboard } from '../../services/admin'
import {
  AdminEmptyState,
  AdminPageHeader,
  AdminPanel,
  AdminSectionHeader,
  AdminStatusBadge,
} from '../../components/admin/AdminPrimitives'
import { getOrderStatusMeta, getPaymentStatusMeta } from '../../utils/orderStatusMeta'
import { formatWibDateTimeWithZone } from '../../utils/dateTime'

const QUICK_ACTIONS = [
  { label: 'Kelola produk', to: '/admin/products', icon: Package },
  { label: 'Kelola pesanan', to: '/admin/orders', icon: ShoppingBag },
  { label: 'Kelola supplier', to: '/admin/suppliers', icon: Truck },
  { label: 'Kelola inventori', to: '/admin/inventory', icon: Boxes },
]

const KPI_ITEMS = [
  { key: 'total_orders', label: 'Total pesanan', hint: 'Semua pesanan tersimpan', icon: ClipboardList },
  { key: 'pending_payment_orders', label: 'Menunggu bayar', hint: 'Pesanan yang belum lunas', icon: AlertTriangle },
  { key: 'paid_orders', label: 'Pesanan lunas', hint: 'Pesanan yang sudah dibayar', icon: ShoppingBag },
  { key: 'paid_revenue', label: 'Pembayaran masuk', hint: 'Total dibayar customer pada pesanan lunas', icon: BadgeDollarSign, currency: true },
  { key: 'low_stock_variants', label: 'Stok rendah', hint: 'Varian aktif stok 5 atau kurang', icon: Boxes },
]

function formatRp(value) {
  return `Rp ${Number(value || 0).toLocaleString('id-ID')}`
}

function DashboardListRow({ title, subtitle, meta, badge, trailing }) {
  return (
    <div className="admin-activity-row">
      <div className="min-w-0 flex-1">
        <p className="admin-row-title">{title}</p>
        {subtitle ? <p className="admin-row-subtitle mt-1">{subtitle}</p> : null}
        {meta ? <p className="admin-activity-meta">{meta}</p> : null}
      </div>
      <div className="min-w-0 text-left">
        {badge ? <div className="flex flex-wrap justify-start gap-2">{badge}</div> : null}
        {trailing ? <div className="mt-2 text-sm font-semibold text-ink-900">{trailing}</div> : null}
      </div>
    </div>
  )
}

export default function AdminDashboardPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['admin-dashboard'],
    queryFn: getAdminDashboard,
  })

  const overview = data?.overview || {}
  const catalogHealth = data?.catalog_health || {}
  const recentOrders = data?.recent_orders || []
  const topSellingProducts = data?.top_selling_products || []
  const recentActivity = data?.recent_activity || []
  const supplierSummary = data?.supplier_summary || []
  const stockAlerts = data?.stock_alerts || []

  return (
    <section className="admin-page">
      <AdminPageHeader
        kicker="Ringkasan"
        title="Dashboard admin"
        note="Fokus ke pesanan, pembayaran, stok, supplier, dan aktivitas terbaru supaya tim admin cepat ambil keputusan."
      />

      <div className="admin-quick-actions">
        {QUICK_ACTIONS.map((item) => {
          const QuickIcon = item.icon

          return (
            <Link
              key={item.to}
              to={item.to}
              className="flex items-center gap-3 rounded-xl border border-surface-200 bg-white px-4 py-3 text-left text-sm font-medium text-ink-800 transition hover:border-brand-200 hover:bg-surface-50"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-surface-50 text-ink-700">
                <QuickIcon size={16} />
              </span>
              {item.label}
            </Link>
          )
        })}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {KPI_ITEMS.map((item) => {
          const StatIcon = item.icon
          const value = overview[item.key] ?? 0

          return (
            <div key={item.key} className="admin-stat-box-emphasis">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="admin-stat-label">{item.label}</p>
                  <p className="admin-stat-value">
                    {isLoading ? '...' : item.currency ? formatRp(value) : value}
                  </p>
                  <p className="mt-1 text-xs leading-5 text-ink-500">{item.hint}</p>
                </div>
                <div className="rounded-xl bg-brand-50 p-2 text-brand-500">
                  <StatIcon size={18} />
                </div>
              </div>
            </div>
          )
        })}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="admin-stat-box">
          <p className="admin-stat-label">Supplier aktif</p>
          <p className="admin-stat-value">{isLoading ? '...' : catalogHealth.suppliers ?? 0}</p>
          <p className="mt-1 text-xs leading-5 text-ink-500">Supplier yang sudah aktif dipakai di flow pengadaan</p>
        </div>
        <div className="admin-stat-box">
          <p className="admin-stat-label">PO diterima</p>
          <p className="admin-stat-value">{isLoading ? '...' : catalogHealth.received_purchase_orders ?? 0}</p>
          <p className="mt-1 text-xs leading-5 text-ink-500">Batch barang masuk yang sudah diterima gudang</p>
        </div>
        <div className="admin-stat-box">
          <p className="admin-stat-label">Siap operasional</p>
          <p className="admin-stat-value">{isLoading ? '...' : catalogHealth.products_ready ?? 0}</p>
          <p className="mt-1 text-xs leading-5 text-ink-500">Produk aktif yang sudah punya supplier dan histori barang masuk</p>
        </div>
        <div className="admin-stat-box">
          <p className="admin-stat-label">Stok ditahan</p>
          <p className="admin-stat-value">{isLoading ? '...' : catalogHealth.outstanding_reserved_units ?? 0}</p>
          <p className="mt-1 text-xs leading-5 text-ink-500">Unit yang masih tertahan order pending</p>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.05fr_0.95fr]">
        <AdminPanel>
          <div className="border-b border-surface-200 px-4 py-3">
            <AdminSectionHeader
              title="Pesanan terbaru"
              description="Pesanan terbaru yang perlu cepat dipantau."
              action={<span className="text-xs text-ink-500">{recentOrders.length} data</span>}
            />
          </div>

          <div className="admin-activity-list">
            {isLoading ? (
              Array.from({ length: 5 }).map((_, index) => (
                <DashboardListRow key={index} title="Memuat..." subtitle="..." meta="..." trailing="..." />
              ))
            ) : recentOrders.length > 0 ? (
              recentOrders.map((order) => (
                <DashboardListRow
                  key={order.id}
                  title={order.order_number}
                  subtitle={order.customer_name}
                  meta={formatWibDateTimeWithZone(order.created_at)}
                  badge={(
                    <>
                      <AdminStatusBadge variant={getOrderStatusMeta(order.status).variant}>
                        {getOrderStatusMeta(order.status).label}
                      </AdminStatusBadge>
                      <AdminStatusBadge variant={getPaymentStatusMeta(order.payment_status).variant}>
                        {getPaymentStatusMeta(order.payment_status).label}
                      </AdminStatusBadge>
                    </>
                  )}
                  trailing={formatRp(order.total)}
                />
              ))
            ) : (
              <AdminEmptyState
                title="Belum ada order"
                description="Pesanan customer akan muncul di sini setelah checkout pertama berhasil dibuat."
              />
            )}
          </div>
        </AdminPanel>

        <AdminPanel>
          <div className="border-b border-surface-200 px-4 py-3">
            <AdminSectionHeader
              title="Produk terlaris"
              description="SKU paling banyak terjual dari pesanan lunas."
              action={<span className="text-xs text-ink-500">{topSellingProducts.length} data</span>}
            />
          </div>

          <div className="admin-activity-list">
            {isLoading ? (
              Array.from({ length: 5 }).map((_, index) => (
                <DashboardListRow key={index} title="Memuat..." subtitle="..." meta="..." trailing="..." />
              ))
            ) : topSellingProducts.length > 0 ? (
              topSellingProducts.map((item) => (
                <DashboardListRow
                  key={`${item.product_id}-${item.variant_id || 'product'}`}
                  title={item.label}
                  subtitle={item.sku || 'Produk tanpa SKU varian'}
                  meta={`${item.sold_units} unit terjual | diskon ${formatRp(item.allocated_discount || 0)}`}
                  trailing={formatRp(item.net_merchandise_revenue ?? item.paid_revenue)}
                />
              ))
            ) : (
              <AdminEmptyState
                title="Belum ada penjualan lunas"
                description="Produk terlaris akan terisi setelah ada pesanan dengan pembayaran lunas."
              />
            )}
          </div>
        </AdminPanel>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_1fr]">
        <AdminPanel>
          <div className="border-b border-surface-200 px-4 py-3">
            <AdminSectionHeader
              title="Aktivitas terbaru"
              description="Pesanan, purchase order, dan stock opname terbaru."
              action={<span className="text-xs text-ink-500">{recentActivity.length} aktivitas</span>}
            />
          </div>

          <div className="admin-activity-list">
            {isLoading ? (
              Array.from({ length: 6 }).map((_, index) => (
                <DashboardListRow key={index} title="Memuat..." subtitle="..." meta="..." />
              ))
            ) : recentActivity.length > 0 ? (
              recentActivity.map((activity, index) => (
                <DashboardListRow
                  key={`${activity.type}-${activity.label}-${index}`}
                  title={activity.label}
                  subtitle={activity.description}
                  meta={`${activity.meta} | ${formatWibDateTimeWithZone(activity.created_at)}`}
                  badge={(
                    <AdminStatusBadge variant="soft" className="capitalize">
                      {activity.type.replace('_', ' ')}
                    </AdminStatusBadge>
                  )}
                  trailing={activity.status}
                />
              ))
            ) : (
              <AdminEmptyState
                title="Aktivitas belum ada"
                description="Aktivitas terbaru akan muncul saat pesanan, PO, atau stock opname mulai berjalan."
              />
            )}
          </div>
        </AdminPanel>

        <AdminPanel>
          <div className="border-b border-surface-200 px-4 py-3">
            <AdminSectionHeader
              title="Ringkasan supplier"
              description="Ringkasan supplier aktif dan kontribusi stok masuk."
              action={<span className="text-xs text-ink-500">{supplierSummary.length} supplier</span>}
            />
          </div>

          <div className="admin-activity-list">
            {isLoading ? (
              Array.from({ length: 4 }).map((_, index) => (
                <DashboardListRow key={index} title="Memuat..." subtitle="..." meta="..." trailing="..." />
              ))
            ) : supplierSummary.length > 0 ? (
              supplierSummary.map((supplier) => (
                <DashboardListRow
                  key={supplier.id}
                  title={supplier.name}
                  subtitle={`${supplier.code} | ${supplier.city || '-'}, ${supplier.province || '-'}`}
                  meta={`${supplier.brands_count || 0} brand | ${supplier.products_count} produk | ${supplier.variants_count} varian | ${supplier.received_purchase_orders_count} PO diterima`}
                  trailing={`${supplier.received_units} unit`}
                />
              ))
            ) : (
              <AdminEmptyState
                title="Belum ada supplier aktif"
                description="Supplier aktif akan muncul di sini setelah data pengadaan diisi."
              />
            )}
          </div>
        </AdminPanel>
      </div>

      <AdminPanel>
        <div className="border-b border-surface-200 px-4 py-3">
          <AdminSectionHeader
            title="Peringatan stok"
            description="Varian aktif yang stoknya sudah rendah dan perlu dipantau."
            action={<span className="text-xs text-ink-500">{stockAlerts.length} alert</span>}
          />
        </div>

        <div className="admin-activity-list">
          {isLoading ? (
            Array.from({ length: 4 }).map((_, index) => (
              <DashboardListRow key={index} title="Memuat..." subtitle="..." meta="..." trailing="..." />
            ))
          ) : stockAlerts.length > 0 ? (
            stockAlerts.map((alert) => (
              <DashboardListRow
                key={alert.variant_id}
                title={`${alert.product_name} - ${alert.variant_name}`}
                subtitle={`${alert.supplier_name || 'Supplier belum dicatat'}${alert.supplier_code ? ` | ${alert.supplier_code}` : ''}`}
                meta={alert.sku || 'Tanpa SKU'}
                badge={<AdminStatusBadge variant="danger">Stok rendah</AdminStatusBadge>}
                trailing={`${alert.stock} / min ${alert.threshold}`}
              />
            ))
          ) : (
            <AdminEmptyState
              title="Belum ada peringatan stok"
              description="Saat ini belum ada varian aktif dengan stok 5 atau kurang."
            />
          )}
        </div>
      </AdminPanel>
    </section>
  )
}
