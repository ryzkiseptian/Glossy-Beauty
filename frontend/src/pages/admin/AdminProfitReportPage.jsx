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
  AdminNote,
  AdminPageHeader,
  AdminPanel,
  AdminReadonlyField,
  AdminSearchField,
  AdminSectionHeader,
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
        kicker="Profitabilitas"
        title="Laporan profit"
        note="Pantau profit bersih, HPP, biaya operasional, dan nilai stok tanpa harus membaca terlalu banyak angka sekaligus."
        meta={`${meta.tracked_items || 0} item terpantau`}
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <AdminStatCard label="Omzet barang bersih" value={formatRp(meta.net_merchandise_revenue || 0)} />
        <AdminStatCard label="Estimasi HPP" value={formatRp(meta.estimated_cogs_paid || 0)} />
        <AdminStatCard label="Profit kotor" value={formatRp(meta.estimated_gross_profit_paid || 0)} />
        <AdminStatCard label="Profit bersih" value={formatRp(meta.estimated_net_profit_paid || 0)} />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <AdminStatCard label="Margin rata-rata" value={`${Number(meta.average_margin_percent || 0).toFixed(1)}%`} />
        <AdminStatCard label="Total biaya operasional" value={formatRp(meta.operational_cost_total || 0)} />
        <AdminStatCard label="Nilai stok beli" value={formatRp(meta.inventory_cost_estimate || 0)} />
        <AdminStatCard label="Item ter-track" value={meta.tracked_items || 0} hint={`${meta.sold_units_snapshotted || 0} unit sudah pakai snapshot HPP`} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.15fr_0.85fr]">
        <AdminPanel>
          <div className="admin-panel-section">
            <AdminSectionHeader
              title="Ringkasan profit & biaya"
              description="Angka pendukung yang tetap penting, tapi tidak perlu memenuhi area KPI utama."
            />
          </div>

          <div className="admin-form-grid">
            <div className="grid gap-3 sm:grid-cols-2">
              <AdminReadonlyField label="Omzet barang kotor" value={formatRp(meta.gross_merchandise_revenue || 0)} />
              <AdminReadonlyField label="Diskon teralokasi" value={formatRp(meta.allocated_discount || 0)} />
              <AdminReadonlyField label="Total dibayar customer" value={formatRp(meta.customer_paid_total || 0)} />
              <AdminReadonlyField label="Pendapatan ongkir" value={formatRp(meta.shipping_revenue_collected || 0)} />
              <AdminReadonlyField label="Fee gateway" value={formatRp(meta.payment_gateway_fee_total || 0)} />
              <AdminReadonlyField label="Subsidi ongkir" value={formatRp(meta.shipping_subsidy_cost_total || 0)} />
              <AdminReadonlyField label="Packaging" value={formatRp(meta.packaging_cost_total || 0)} />
              <AdminReadonlyField label="Operasional lain" value={formatRp(meta.other_operational_cost_total || 0)} />
            </div>

            <AdminNote title="Catatan basis biaya">
              HPP pesanan baru dihitung dari snapshot biaya saat stok terpakai. Item yang belum punya snapshot masih memakai estimasi cadangan.
            </AdminNote>
          </div>
        </AdminPanel>

        <AdminPanel>
          <div className="admin-panel-section">
            <AdminSectionHeader
              title="Snapshot inventori"
              description="Nilai stok saat ini untuk bantu baca potensi margin yang masih tersimpan di gudang."
            />
          </div>

          <div className="admin-form-grid">
            <div className="grid gap-3">
              <AdminReadonlyField label="Nilai stok beli" value={formatRp(meta.inventory_cost_estimate || 0)} />
              <AdminReadonlyField label="Nilai stok jual" value={formatRp(meta.inventory_retail_value || 0)} />
              <AdminReadonlyField label="Potensi margin stok" value={formatRp(meta.inventory_margin_potential || 0)} />
              <AdminReadonlyField label="Unit estimasi" value={meta.sold_units_fallback_estimated || 0} helper="Masih pakai estimasi karena belum ada snapshot HPP" />
            </div>
          </div>
        </AdminPanel>
      </div>

      <AdminPanel>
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
              className={`${ADMIN_SELECT_CLASS} min-w-0 xl:w-[12rem]`}
            >
              <option value="all">Semua tipe</option>
              <option value="product">Produk</option>
              <option value="variant">Varian</option>
            </select>

            <select
              value={filters.supplier_id}
              onChange={(event) => setFilters((current) => ({ ...current, supplier_id: event.target.value }))}
              className={`${ADMIN_SELECT_CLASS} min-w-0 xl:w-[12rem]`}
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
              className={`${ADMIN_BUTTON_CLASS} w-full justify-center xl:w-auto`}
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
            Memperbarui laporan profit...
          </div>
        )}

        {isError && (
          <div className="border-b border-danger-100 bg-danger-50 px-4 py-3 text-sm text-danger-600">
            {resolveErrorMessage(error, 'Laporan profit belum bisa dimuat.')}
          </div>
        )}

        <div className="px-4 py-4">
          <div className="admin-table-shell">
            <div className="admin-table-head xl:grid-cols-[1.2fr_0.92fr_0.95fr_0.95fr_0.88fr]">
              <span className="admin-table-label">Item</span>
              <span className="admin-table-label">Supplier</span>
              <span className="admin-table-label">Margin</span>
              <span className="admin-table-label">Profit</span>
              <span className="admin-table-label">Stok</span>
            </div>

            <div className="admin-table-body">
              {isLoading ? (
                <div className="px-4 py-8 text-sm text-ink-500">Memuat laporan profit...</div>
              ) : rows.length > 0 ? (
                rows.map((row) => (
                  <div key={row.key} className="admin-table-row xl:grid-cols-[1.2fr_0.92fr_0.95fr_0.95fr_0.88fr] xl:items-start">
                    <div className="admin-table-cell">
                      <p className="admin-mobile-label">Item</p>
                      <p className="admin-row-title">{row.label}</p>
                      <p className="admin-row-subtitle mt-1">{row.sku || row.type}</p>
                    </div>

                    <div className="admin-table-cell">
                      <p className="admin-mobile-label">Supplier</p>
                      <div className="admin-table-summary">
                        <p><strong>{row.supplier_name || '-'}</strong></p>
                        <p>{row.supplier_code || 'Tanpa kode'}</p>
                      </div>
                    </div>

                    <div className="admin-table-cell">
                      <p className="admin-mobile-label">Margin</p>
                      <div className="admin-table-summary">
                        <p><strong>Jual aktif:</strong> {formatRp(row.selling_price || 0)}</p>
                        <p><strong>Beli rata-rata:</strong> {formatRp(row.avg_purchase_cost || 0)}</p>
                        <p><strong>Margin:</strong> {formatRp(row.margin_per_unit || 0)} | {Number(row.margin_percent || 0).toFixed(1)}%</p>
                      </div>
                    </div>

                    <div className="admin-table-cell">
                      <p className="admin-mobile-label">Profit</p>
                      <div className="admin-table-summary">
                        <p><strong>Unit terjual:</strong> {row.sold_units_paid}</p>
                        <p><strong>Profit bersih:</strong> {formatRp(row.estimated_net_profit_paid || 0)}</p>
                        <p><strong>Omzet bersih:</strong> {formatRp(row.net_merchandise_revenue || 0)}</p>
                      </div>
                    </div>

                    <div className="admin-table-cell">
                      <p className="admin-mobile-label">Stok</p>
                      <div className="admin-table-summary">
                        <p><strong>Stok tersedia:</strong> {row.current_stock}</p>
                        <p><strong>Nilai beli:</strong> {formatRp(Number(row.current_stock || 0) * Number(row.avg_purchase_cost || 0))}</p>
                        <p><strong>Nilai jual:</strong> {formatRp(Number(row.current_stock || 0) * Number(row.selling_price || 0))}</p>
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
