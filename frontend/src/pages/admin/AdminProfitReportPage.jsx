import { useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { RefreshCcw } from 'lucide-react'
import {
  getAdminProfitReport,
  getAdminSupplierOptions,
} from '../../services/admin'
import Button from '../../components/ui/Button'
import {
  ADMIN_BUTTON_CLASS,
  ADMIN_SELECT_CLASS,
  AdminEmptyState,
  AdminPageHeader,
  AdminPanel,
  AdminSearchField,
  AdminStatCard,
} from '../../components/admin/AdminPrimitives'

export default function AdminProfitReportPage() {
  const queryClient = useQueryClient()
  const [filters, setFilters] = useState({ search: '', type: 'all', supplier_id: '' })

  const { data: supplierOptions = [] } = useQuery({
    queryKey: ['admin-supplier-options'],
    queryFn: getAdminSupplierOptions,
  })

  const { data, isLoading, isFetching, isError, error } = useQuery({
    queryKey: ['admin-profit-report', filters],
    queryFn: () =>
      getAdminProfitReport({
        search: filters.search || undefined,
        type: filters.type !== 'all' ? filters.type : undefined,
        supplier_id: filters.supplier_id || undefined,
      }),
  })

  const rows = useMemo(() => data?.data || [], [data?.data])
  const meta = data?.meta || {}

  return (
    <section className="admin-page">
      <AdminPageHeader
        kicker="Revenue vs cost"
        title="Laporan profit"
        note="Halaman ini memisahkan omzet barang kotor, diskon, gross profit, lalu menurunkannya lagi dengan biaya operasional per order seperti fee gateway, subsidi ongkir, packaging, dan biaya lain. Untuk order baru, HPP sudah dikunci di item order saat stok committed."
        meta={`${meta.tracked_items || 0} item ter-track`}
      />

      <div className="grid gap-3 sm:grid-cols-5">
        <AdminStatCard label="Omzet barang kotor" value={formatRp(meta.gross_merchandise_revenue || 0)} />
        <AdminStatCard label="Diskon teralokasi" value={formatRp(meta.allocated_discount || 0)} />
        <AdminStatCard label="Omzet barang bersih" value={formatRp(meta.net_merchandise_revenue || 0)} />
        <AdminStatCard label="Estimasi HPP" value={formatRp(meta.estimated_cogs_paid || 0)} />
        <AdminStatCard label="Gross profit" value={formatRp(meta.estimated_gross_profit_paid || 0)} />
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-5">
        <AdminStatCard label="Margin rata-rata" value={`${Number(meta.average_margin_percent || 0).toFixed(1)}%`} />
        <AdminStatCard label="Unit fallback" value={meta.sold_units_fallback_estimated || 0} hint={`${meta.sold_units_snapshotted || 0} unit sudah pakai snapshot HPP`} />
        <AdminStatCard label="Total dibayar customer" value={formatRp(meta.customer_paid_total || 0)} />
        <AdminStatCard label="Pendapatan ongkir" value={formatRp(meta.shipping_revenue_collected || 0)} />
        <AdminStatCard label="Net profit" value={formatRp(meta.estimated_net_profit_paid || 0)} />
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-5">
        <AdminStatCard label="Fee gateway" value={formatRp(meta.payment_gateway_fee_total || 0)} />
        <AdminStatCard label="Subsidi ongkir" value={formatRp(meta.shipping_subsidy_cost_total || 0)} />
        <AdminStatCard label="Packaging" value={formatRp(meta.packaging_cost_total || 0)} />
        <AdminStatCard label="Operasional lain" value={formatRp(meta.other_operational_cost_total || 0)} />
        <AdminStatCard label="Total ops cost" value={formatRp(meta.operational_cost_total || 0)} />
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <AdminStatCard label="Nilai stok beli" value={formatRp(meta.inventory_cost_estimate || 0)} />
        <AdminStatCard label="Nilai stok jual" value={formatRp(meta.inventory_retail_value || 0)} />
        <AdminStatCard label="Potensi margin stok" value={formatRp(meta.inventory_margin_potential || 0)} />
      </div>

      <AdminPanel className="mt-4">
        <div className="border-b border-surface-200 px-4 py-4">
          <div className="admin-toolbar-grid">
            <AdminSearchField
              value={filters.search}
              onChange={(event) => setFilters((current) => ({ ...current, search: event.target.value }))}
              placeholder="Cari item / SKU / supplier"
            />

            <select
              value={filters.type}
              onChange={(event) => setFilters((current) => ({ ...current, type: event.target.value }))}
              className={`${ADMIN_SELECT_CLASS} min-w-0`}
            >
              <option value="all">Semua tipe</option>
              <option value="product">Produk</option>
              <option value="variant">Variant</option>
            </select>

            <select
              value={filters.supplier_id}
              onChange={(event) => setFilters((current) => ({ ...current, supplier_id: event.target.value }))}
              className={`${ADMIN_SELECT_CLASS} min-w-0`}
            >
              <option value="">Semua supplier</option>
              {supplierOptions.map((supplier) => (
                <option key={supplier.id} value={supplier.id}>
                  {supplier.name}
                </option>
              ))}
            </select>

            <Button
              variant="outline"
              size="sm"
              className={`${ADMIN_BUTTON_CLASS} w-full justify-center xl:w-auto xl:justify-self-end`}
              iconLeft={<RefreshCcw size={14} />}
              onClick={() => {
                queryClient.invalidateQueries({ queryKey: ['admin-profit-report'] })
              }}
            >
              Muat ulang
            </Button>
          </div>
        </div>

        {isFetching && !isLoading && (
          <div className="border-b border-surface-200 px-4 py-3 text-sm text-ink-500">
            Memperbarui report profit...
          </div>
        )}

        {isError && (
          <div className="border-b border-danger-100 bg-danger-50 px-4 py-3 text-sm text-danger-600">
            {resolveErrorMessage(error, 'Report profit belum bisa dimuat.')}
          </div>
        )}

        <div className="px-4 py-4">
          <div className="admin-table-shell">
            <div className="admin-table-head md:grid-cols-[1.2fr_0.95fr_1.15fr_1.15fr_1.1fr]">
              <span className="admin-table-label">Item</span>
              <span className="admin-table-label">Supplier</span>
              <span className="admin-table-label">Harga</span>
              <span className="admin-table-label">Profit paid</span>
              <span className="admin-table-label">Stok</span>
            </div>

            <div className="admin-table-body">
              {isLoading ? (
                <div className="px-4 py-8 text-sm text-ink-500">Memuat report profit...</div>
              ) : rows.length > 0 ? (
                rows.map((row) => (
                  <div key={row.key} className="admin-table-row md:grid-cols-[1.2fr_0.95fr_1.15fr_1.15fr_1.1fr] md:items-start">
                    <div className="admin-table-cell">
                      <p className="admin-mobile-label">Item</p>
                      <p className="admin-row-title">{row.label}</p>
                      <p className="admin-row-subtitle mt-1">{row.sku || row.type}</p>
                    </div>

                    <div className="admin-table-cell">
                      <p className="admin-mobile-label">Supplier</p>
                      <div className="admin-table-summary">
                        <p><strong>Nama:</strong> {row.supplier_name || '-'}</p>
                        <p><strong>Kode:</strong> {row.supplier_code || '-'}</p>
                      </div>
                    </div>

                    <div className="admin-table-cell">
                      <p className="admin-mobile-label">Harga</p>
                      <div className="admin-table-summary">
                        <p><strong>Beli rata-rata:</strong> {formatRp(row.avg_purchase_cost || 0)}</p>
                        <p><strong>Beli terakhir:</strong> {formatRp(row.last_purchase_cost || 0)}</p>
                        <p><strong>Jual aktif:</strong> {formatRp(row.selling_price || 0)}</p>
                        <p><strong>Margin/unit:</strong> {formatRp(row.margin_per_unit || 0)} ({Number(row.margin_percent || 0).toFixed(1)}%)</p>
                      </div>
                    </div>

                    <div className="admin-table-cell">
                      <p className="admin-mobile-label">Profit paid</p>
                      <div className="admin-table-summary">
                        <p><strong>Unit sold:</strong> {row.sold_units_paid}</p>
                        <p><strong>Snapshot HPP:</strong> {row.sold_units_snapshotted} unit</p>
                        <p><strong>Fallback:</strong> {row.sold_units_fallback_estimated} unit</p>
                        <p><strong>Omzet kotor:</strong> {formatRp(row.gross_merchandise_revenue || 0)}</p>
                        <p><strong>Diskon:</strong> {formatRp(row.allocated_discount || 0)}</p>
                        <p><strong>Omzet bersih:</strong> {formatRp(row.net_merchandise_revenue || 0)}</p>
                        <p><strong>Estimasi HPP:</strong> {formatRp(row.estimated_cogs_paid || 0)}</p>
                        <p><strong>Gross profit:</strong> {formatRp(row.estimated_gross_profit_paid || 0)}</p>
                        <p><strong>Ops cost:</strong> {formatRp(row.allocated_operational_cost_total || 0)}</p>
                        <p><strong>Net profit:</strong> {formatRp(row.estimated_net_profit_paid || 0)}</p>
                      </div>
                    </div>

                    <div className="admin-table-cell">
                      <p className="admin-mobile-label">Stok</p>
                      <div className="admin-table-summary">
                        <p><strong>On hand:</strong> {row.current_stock}</p>
                        <p><strong>Gateway fee:</strong> {formatRp(row.allocated_payment_gateway_fee || 0)}</p>
                        <p><strong>Subsidi ongkir:</strong> {formatRp(row.allocated_shipping_subsidy_cost || 0)}</p>
                        <p><strong>Packaging:</strong> {formatRp(row.allocated_packaging_cost || 0)}</p>
                        <p><strong>Ops lain:</strong> {formatRp(row.allocated_other_operational_cost || 0)}</p>
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <AdminEmptyState
                  title="Belum ada data profit yang bisa dihitung"
                  description="Report ini baru muncul untuk item yang sudah punya histori receiving PO sebagai cost basis."
                />
              )}
            </div>
          </div>
        </div>
      </AdminPanel>
    </section>
  )
}

function formatRp(value) {
  return `Rp ${Number(value || 0).toLocaleString('id-ID')}`
}

function resolveErrorMessage(error, fallback) {
  if (error?.response?.data?.message) return error.response.data.message

  const validationErrors = error?.response?.data?.errors
  if (validationErrors && typeof validationErrors === 'object') {
    const firstError = Object.values(validationErrors).flat()[0]
    if (firstError) return firstError
  }

  return fallback
}
