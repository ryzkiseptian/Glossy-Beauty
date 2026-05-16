import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus, RefreshCcw } from 'lucide-react'
import toast from 'react-hot-toast'
import {
  createAdminInventoryAdjustment,
  createAdminInventoryStockIn,
  createAdminInventoryStockOut,
  getAdminInventoryLowStock,
  getAdminInventoryMovements,
  getAdminInventoryOptions,
  getAdminInventorySummary,
} from '../../services/admin'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'
import {
  ADMIN_BUTTON_CLASS,
  ADMIN_SELECT_CLASS,
  AdminAuditMeta,
  AdminChoiceButton,
  AdminEmptyState,
  AdminFormActions,
  AdminFormField,
  AdminNote,
  AdminPageHeader,
  AdminPagination,
  AdminPanel,
  AdminReadonlyField,
  AdminSearchField,
  AdminSectionHeader,
  AdminStatCard,
} from '../../components/admin/AdminPrimitives'

const DEFAULT_FORM = {
  operation: 'stock_in',
  target_type: 'product',
  product_id: '',
  variant_id: '',
  supplier_id: '',
  quantity: '1',
  target_stock: '0',
  notes: '',
}

const MOVEMENT_LABELS = {
  stock_in: 'Stok masuk',
  stock_out: 'Stok keluar',
  adjustment: 'Penyesuaian',
  reserved: 'Ditahan',
  committed: 'Terpakai',
  released: 'Dilepas',
}

export default function AdminInventoryPage() {
  const queryClient = useQueryClient()
  const [filters, setFilters] = useState({ search: '', type: 'all', supplier_id: '', page: 1 })
  const [lowStockFilters, setLowStockFilters] = useState({ search: '', type: 'all', supplier_id: '', threshold: 10 })
  const [form, setForm] = useState(DEFAULT_FORM)

  const { data: summary, isLoading: isSummaryLoading } = useQuery({
    queryKey: ['admin-inventory-summary'],
    queryFn: getAdminInventorySummary,
  })

  const { data: options, isLoading: isOptionsLoading } = useQuery({
    queryKey: ['admin-inventory-options'],
    queryFn: getAdminInventoryOptions,
  })

  const { data: lowStockItems, isLoading: isLowStockLoading } = useQuery({
    queryKey: ['admin-inventory-low-stock', lowStockFilters],
    queryFn: () =>
      getAdminInventoryLowStock({
        threshold: lowStockFilters.threshold,
        type: lowStockFilters.type !== 'all' ? lowStockFilters.type : undefined,
        supplier_id: lowStockFilters.supplier_id || undefined,
        search: lowStockFilters.search || undefined,
      }),
  })

  const { data, isLoading, isFetching, isError, error } = useQuery({
    queryKey: ['admin-inventory-movements', filters],
    queryFn: () =>
      getAdminInventoryMovements({
        page: filters.page,
        per_page: 12,
        search: filters.search || undefined,
        type: filters.type !== 'all' ? filters.type : undefined,
        supplier_id: filters.supplier_id || undefined,
      }),
  })

  const products = useMemo(() => options?.products || [], [options?.products])
  const suppliers = useMemo(() => options?.suppliers || [], [options?.suppliers])
  const selectedProduct = useMemo(
    () => products.find((item) => String(item.id) === String(form.product_id)) || null,
    [form.product_id, products]
  )
  const variantOptions = useMemo(() => selectedProduct?.variants || [], [selectedProduct?.variants])
  const selectedVariant = useMemo(
    () => variantOptions.find((item) => String(item.id) === String(form.variant_id)) || null,
    [form.variant_id, variantOptions]
  )
  const selectedSupplier = useMemo(
    () => suppliers.find((item) => String(item.id) === String(form.supplier_id)) || null,
    [form.supplier_id, suppliers]
  )
  const selectedTargetLabel = form.target_type === 'variant'
    ? selectedVariant?.shade_name || '-'
    : selectedProduct?.name || '-'

  const saveMutation = useMutation({
    mutationFn: (payload) => {
      if (payload.operation === 'stock_out') return createAdminInventoryStockOut(payload)
      if (payload.operation === 'adjustment') return createAdminInventoryAdjustment(payload)
      return createAdminInventoryStockIn(payload)
    },
    onSuccess: () => {
      toast.success('Movement stok berhasil disimpan')
      queryClient.invalidateQueries({ queryKey: ['admin-inventory-summary'] })
      queryClient.invalidateQueries({ queryKey: ['admin-inventory-movements'] })
      queryClient.invalidateQueries({ queryKey: ['admin-inventory-low-stock'] })
      resetForm()
    },
    onError: (mutationError) => {
      toast.error(resolveErrorMessage(mutationError, 'Belum bisa menyimpan movement stok'))
    },
  })

  const movements = useMemo(() => data?.data || [], [data?.data])

  function resetForm() {
    setForm((current) => ({
      ...DEFAULT_FORM,
      product_id: current.product_id,
    }))
  }

  function handleSubmit(event) {
    event.preventDefault()

    const targetId = form.target_type === 'variant' ? form.variant_id : form.product_id

    saveMutation.mutate({
      operation: form.operation,
      target_type: form.target_type,
      target_id: Number(targetId),
      supplier_id: form.supplier_id ? Number(form.supplier_id) : null,
      ...(form.operation === 'adjustment'
        ? { target_stock: Number(form.target_stock || 0) }
        : { quantity: Number(form.quantity || 0) }),
      notes: form.notes?.trim() || null,
    })
  }

  const submitDisabled = isOptionsLoading
    || saveMutation.isPending
    || !form.product_id
    || (form.target_type === 'variant' && !form.variant_id)

  return (
    <section className="admin-page">
      <AdminPageHeader
        kicker="Kontrol stok"
        title="Inventori"
        note="Semua stok masuk, stok keluar, penyesuaian, dan pergerakan dari pesanan sekarang tercatat di satu histori."
        meta={`${data?.total || 0} riwayat`}
      />

      <div className="grid gap-3 sm:grid-cols-5">
        <AdminStatCard label="Total unit" value={isSummaryLoading ? '...' : summary?.total_units || 0} />
        <AdminStatCard label="Stok rendah" value={isSummaryLoading ? '...' : summary?.low_stock_items || 0} />
        <AdminStatCard label="SKU utama" value={isSummaryLoading ? '...' : summary?.simple_products || 0} />
        <AdminStatCard label="SKU varian" value={isSummaryLoading ? '...' : summary?.variant_skus || 0} />
        <AdminStatCard label="Supplier aktif" value={isSummaryLoading ? '...' : summary?.active_suppliers || 0} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.45fr)_24rem]">
        <AdminPanel>
          <div className="border-b border-surface-200 px-4 py-4">
            <div className="admin-toolbar-grid">
              <AdminSearchField
                value={filters.search}
                onChange={(event) => setFilters((current) => ({ ...current, page: 1, search: event.target.value }))}
                placeholder="Cari produk / shade / supplier"
              />

              <select
                value={filters.type}
                onChange={(event) => setFilters((current) => ({ ...current, page: 1, type: event.target.value }))}
                className={`${ADMIN_SELECT_CLASS} min-w-0`}
              >
                <option value="all">Semua tipe</option>
                <option value="stock_in">Stok masuk</option>
                <option value="stock_out">Stok keluar</option>
                <option value="adjustment">Penyesuaian</option>
                <option value="reserved">Ditahan</option>
                <option value="committed">Terpakai</option>
                <option value="released">Dilepas</option>
              </select>

              <select
                value={filters.supplier_id}
                onChange={(event) => setFilters((current) => ({ ...current, page: 1, supplier_id: event.target.value }))}
                className={`${ADMIN_SELECT_CLASS} min-w-0`}
              >
                <option value="">Semua supplier</option>
                {suppliers.map((supplier) => (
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
                  queryClient.invalidateQueries({ queryKey: ['admin-inventory-summary'] })
                  queryClient.invalidateQueries({ queryKey: ['admin-inventory-movements'] })
                  queryClient.invalidateQueries({ queryKey: ['admin-inventory-low-stock'] })
                }}
              >
                Muat ulang
              </Button>
            </div>
          </div>

          {isFetching && !isLoading && (
            <div className="border-b border-surface-200 px-4 py-3 text-sm text-ink-500">
              Memperbarui histori movement...
            </div>
          )}

          {isError && (
            <div className="border-b border-danger-100 bg-danger-50 px-4 py-3 text-sm text-danger-600">
              {resolveErrorMessage(error, 'Data movement belum bisa dimuat.')}
            </div>
          )}

          <div className="px-4 py-4">
            <div className="admin-table-shell">
              <div className="admin-table-head xl:grid-cols-[0.7fr_1.25fr_0.95fr_0.88fr]">
                <span className="admin-table-label">Tipe</span>
                <span className="admin-table-label">Item</span>
                <span className="admin-table-label">Pergerakan</span>
                <span className="admin-table-label">Aktivitas</span>
              </div>

              <div className="admin-table-body">
                {isLoading ? (
                  <div className="px-4 py-8 text-sm text-ink-500">Memuat histori inventori...</div>
                ) : movements.length > 0 ? (
                  movements.map((movement) => (
                    <div key={movement.id} className="admin-table-row xl:grid-cols-[0.7fr_1.25fr_0.95fr_0.88fr] xl:items-start">
                      <div className="admin-table-cell">
                        <p className="admin-mobile-label">Tipe</p>
                        <span className={getMovementBadgeClass(movement.direction)}>
                          {MOVEMENT_LABELS[movement.type] || movement.type}
                        </span>
                        <p className="admin-row-subtitle mt-2">
                          {movement.direction === 'in' ? 'Masuk' : movement.direction === 'out' ? 'Keluar' : 'Netral'}
                        </p>
                      </div>

                      <div className="admin-table-cell">
                        <p className="admin-mobile-label">Item</p>
                        <p className="admin-row-title">{movement.target_label}</p>
                        <p className="admin-row-subtitle mt-1">{movement.sku || movement.target_type}</p>
                        <p className="admin-row-subtitle mt-2">
                          Supplier: {movement.supplier_name || '-'}{movement.supplier_code ? ` (${movement.supplier_code})` : ''}
                        </p>
                      </div>

                      <div className="admin-table-cell">
                        <p className="admin-mobile-label">Pergerakan</p>
                        <div className="admin-table-summary">
                          <p><strong>Qty:</strong> {movement.quantity}</p>
                          <p><strong>Sebelum:</strong> {movement.stock_before}</p>
                          <p><strong>Sesudah:</strong> {movement.stock_after}</p>
                          <p className="line-clamp-2"><strong>Catatan:</strong> {movement.notes || '-'}</p>
                        </div>
                      </div>

                      <div className="admin-table-cell">
                        <p className="admin-mobile-label">Aktivitas</p>
                        <AdminAuditMeta date={movement.created_at} actorName={movement.created_by_name} fallbackActor="Sistem" />
                      </div>
                    </div>
                  ))
                ) : (
                  <AdminEmptyState title="Belum ada pergerakan stok" description="Mulai dari stok masuk atau penyesuaian pertama agar histori inventori cepat terbentuk." />
                )}
              </div>
            </div>

            <AdminPagination
              currentPage={data?.current_page || 1}
              lastPage={data?.last_page || 1}
              isBusy={isFetching}
              onPrev={() => setFilters((current) => ({ ...current, page: Math.max(1, current.page - 1) }))}
              onNext={() => setFilters((current) => ({ ...current, page: current.page + 1 }))}
            />
          </div>

          <div className="border-t border-surface-200 px-4 py-4">
            <AdminSectionHeader
              title="Stok rendah operasional"
              description="Item dengan stok 10 atau kurang, siap dipakai untuk prioritas restock."
            />
            <div className="mt-4 grid gap-3 lg:grid-cols-[minmax(0,1.4fr)_0.85fr_0.95fr_0.7fr]">
              <AdminSearchField
                value={lowStockFilters.search}
                onChange={(event) => setLowStockFilters((current) => ({ ...current, search: event.target.value }))}
                placeholder="Cari item / SKU / supplier"
              />
              <select
                value={lowStockFilters.type}
                onChange={(event) => setLowStockFilters((current) => ({ ...current, type: event.target.value }))}
                className={ADMIN_SELECT_CLASS}
              >
                <option value="all">Semua tipe</option>
                <option value="product">Produk</option>
                <option value="variant">Variant</option>
              </select>
              <select
                value={lowStockFilters.supplier_id}
                onChange={(event) => setLowStockFilters((current) => ({ ...current, supplier_id: event.target.value }))}
                className={ADMIN_SELECT_CLASS}
              >
                <option value="">Semua supplier</option>
                {suppliers.map((supplier) => (
                  <option key={supplier.id} value={supplier.id}>
                    {supplier.name}
                  </option>
                ))}
              </select>
              <Input
                type="number"
                min="1"
                value={lowStockFilters.threshold}
                onChange={(event) => setLowStockFilters((current) => ({ ...current, threshold: Number(event.target.value || 1) }))}
                placeholder="Threshold"
              />
            </div>
            <div className="mt-4 space-y-3">
              {isLowStockLoading ? (
                <p className="text-sm text-ink-500">Memuat item low stock...</p>
              ) : lowStockItems?.length ? (
                lowStockItems.map((item) => (
                  <AdminNote
                    key={`${item.type}-${item.variant_id || item.product_id}`}
                    tone={item.stock <= 3 ? 'danger' : 'warning'}
                    className="space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="admin-row-title">{item.label}</p>
                        <p className="admin-row-subtitle mt-1">{item.sku || item.type}</p>
                      </div>
                      <span className={item.stock <= 3 ? 'admin-status-pill border-danger-100 bg-danger-50 text-danger-600' : 'admin-status-pill border-warning-100 bg-warning-50 text-warning-700'}>
                        Stok {item.stock}
                      </span>
                    </div>
                    <p className="text-xs leading-5 text-inherit/80">
                      Supplier: {item.supplier_name || '-'}{item.supplier_code ? ` (${item.supplier_code})` : ''}
                    </p>
                  </AdminNote>
                ))
              ) : (
                <p className="text-sm text-ink-500">Belum ada item yang masuk low stock.</p>
              )}
            </div>
          </div>
        </AdminPanel>

        <AdminPanel className="admin-editor-panel">
          <form onSubmit={handleSubmit}>
            <div className="admin-panel-section">
              <AdminSectionHeader
                title="Input movement stok"
                description="Pakai ini untuk stok masuk, stok keluar, atau penyesuaian manual sebelum modul purchase order masuk."
              />
            </div>

            <div className="admin-form-grid">
              <AdminNote
                title={form.operation === 'adjustment' ? 'Mode adjustment aktif' : 'Keterangan input'}
                tone={form.operation === 'adjustment' ? 'warning' : 'neutral'}
              >
                {form.operation === 'adjustment'
                  ? 'Penyesuaian dipakai untuk menetapkan stok akhir aktual. Pastikan angka finalnya benar sebelum disimpan.'
                  : 'Gunakan stok masuk untuk barang datang dan stok keluar untuk pengurangan manual di luar alur order otomatis.'}
              </AdminNote>

              <AdminFormField label="Tipe movement">
                <div className="grid grid-cols-3 gap-2">
                  {['stock_in', 'stock_out', 'adjustment'].map((operation) => (
                    <AdminChoiceButton
                      key={operation}
                      onClick={() => setForm((current) => ({ ...current, operation }))}
                      active={form.operation === operation}
                    >
                      {MOVEMENT_LABELS[operation]}
                    </AdminChoiceButton>
                  ))}
                </div>
              </AdminFormField>

              <AdminFormField label="Target stok">
                <div className="grid grid-cols-2 gap-2">
                  <AdminChoiceButton
                    onClick={() => setForm((current) => ({ ...current, target_type: 'product', variant_id: '' }))}
                    active={form.target_type === 'product'}
                  >
                    Produk
                  </AdminChoiceButton>
                  <AdminChoiceButton
                    onClick={() => setForm((current) => ({ ...current, target_type: 'variant' }))}
                    active={form.target_type === 'variant'}
                  >
                    Variant
                  </AdminChoiceButton>
                </div>
              </AdminFormField>

              <AdminFormField label="Produk">
                <select
                  value={form.product_id}
                  onChange={(event) => setForm((current) => ({ ...current, product_id: event.target.value, variant_id: '' }))}
                  className={ADMIN_SELECT_CLASS}
                  required
                >
                  <option value="">Pilih produk</option>
                  {products.map((product) => (
                    <option key={product.id} value={product.id}>
                      {product.name}
                    </option>
                  ))}
                </select>
              </AdminFormField>

              {form.target_type === 'variant' && (
                <AdminFormField label="Shade / variant">
                  <select
                    value={form.variant_id}
                    onChange={(event) => setForm((current) => ({ ...current, variant_id: event.target.value }))}
                    className={ADMIN_SELECT_CLASS}
                    required
                  >
                    <option value="">Pilih variant</option>
                    {variantOptions.map((variant) => (
                      <option key={variant.id} value={variant.id}>
                        {variant.shade_name} {variant.sku ? `(${variant.sku})` : ''}
                      </option>
                    ))}
                  </select>
                </AdminFormField>
              )}

              <AdminFormField label="Supplier">
                <select
                  value={form.supplier_id}
                  onChange={(event) => setForm((current) => ({ ...current, supplier_id: event.target.value }))}
                  className={ADMIN_SELECT_CLASS}
                >
                  <option value="">Tanpa supplier</option>
                  {suppliers.map((supplier) => (
                    <option key={supplier.id} value={supplier.id}>
                      {supplier.name}
                    </option>
                  ))}
                </select>
              </AdminFormField>

              {form.operation === 'adjustment' ? (
                <AdminFormField label="Stok akhir">
                  <Input
                    type="number"
                    min="0"
                    value={form.target_stock}
                    onChange={(event) => setForm((current) => ({ ...current, target_stock: event.target.value }))}
                    required
                  />
                </AdminFormField>
              ) : (
                <AdminFormField label="Jumlah">
                  <Input
                    type="number"
                    min="1"
                    value={form.quantity}
                    onChange={(event) => setForm((current) => ({ ...current, quantity: event.target.value }))}
                    required
                  />
                </AdminFormField>
              )}

              <AdminFormField label="Catatan">
                <textarea
                  value={form.notes}
                  onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))}
                  rows={3}
                  className="w-full rounded-lg border border-surface-200 px-3 py-2.5 text-sm text-ink-900 outline-none transition focus:border-brand-300 focus:ring-2 focus:ring-brand-100"
                />
              </AdminFormField>

              <AdminNote title="Ringkasan draft movement">
                Periksa target item, supplier, dan jumlah sebelum menyimpan supaya histori stok tetap mudah dibaca tim operasional.
              </AdminNote>

              <div className="grid gap-3 sm:grid-cols-2">
                <AdminReadonlyField label="Item" value={selectedTargetLabel} helper={selectedProduct?.sku || selectedVariant?.sku || form.target_type} />
                <AdminReadonlyField label="Supplier" value={selectedSupplier?.name || '-'} helper={selectedSupplier?.code || 'Tanpa supplier'} />
                <AdminReadonlyField label="Tipe movement" value={MOVEMENT_LABELS[form.operation] || '-'} helper={form.target_type === 'variant' ? 'Target per variant' : 'Target per produk'} />
                <AdminReadonlyField
                  label={form.operation === 'adjustment' ? 'Stok akhir' : 'Jumlah'}
                  value={form.operation === 'adjustment' ? (form.target_stock || '0') : (form.quantity || '0')}
                  helper={form.operation === 'adjustment' ? 'Nilai stok final setelah penyesuaian' : 'Unit yang ditambahkan atau dikurangi'}
                />
              </div>
            </div>

            <AdminFormActions
              title="Simpan pergerakan stok"
              note="Target item, supplier, dan jumlah yang aktif di atas akan dicatat ke histori stok."
              primaryAction={(
                <Button type="submit" size="sm" className={ADMIN_BUTTON_CLASS} iconLeft={<Plus size={14} />} disabled={submitDisabled}>
                  {saveMutation.isPending ? 'Menyimpan...' : 'Simpan movement'}
                </Button>
              )}
              secondaryAction={(
                <Button type="button" variant="secondary" size="sm" className={ADMIN_BUTTON_CLASS} onClick={resetForm} disabled={saveMutation.isPending}>
                  Reset form
                </Button>
              )}
            />
          </form>
        </AdminPanel>
      </div>
    </section>
  )
}

function getMovementBadgeClass(direction) {
  if (direction === 'in') return 'admin-status-pill admin-status-active'
  if (direction === 'out') return 'admin-status-pill border-danger-100 bg-danger-50 text-danger-600'
  return 'admin-status-pill admin-status-inactive'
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
