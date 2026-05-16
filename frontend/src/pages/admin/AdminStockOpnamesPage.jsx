import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckCheck, Pencil, Plus, RefreshCcw } from 'lucide-react'
import toast from 'react-hot-toast'
import {
  applyAdminStockOpname,
  createAdminStockOpname,
  getAdminStockOpnameOptions,
  getAdminStockOpnames,
  updateAdminStockOpname,
} from '../../services/admin'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'
import {
  ADMIN_BUTTON_CLASS,
  ADMIN_SELECT_CLASS,
  AdminAuditMeta,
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
  AdminStatusBadge,
  AdminTableActionButton,
} from '../../components/admin/AdminPrimitives'
import { formatWibDateTimeWithZone } from '../../utils/dateTime'

const DEFAULT_ITEM = {
  target_type: 'product',
  product_id: '',
  variant_id: '',
  counted_stock: '0',
  notes: '',
  system_stock: '',
}

const DEFAULT_FORM = {
  notes: '',
  items: [DEFAULT_ITEM],
}

const STATUS_LABELS = {
  draft: 'Draft',
  applied: 'Applied',
}

export default function AdminStockOpnamesPage() {
  const queryClient = useQueryClient()
  const [filters, setFilters] = useState({ search: '', status: 'all', page: 1 })
  const [mode, setMode] = useState('create')
  const [editingId, setEditingId] = useState(null)
  const [form, setForm] = useState(DEFAULT_FORM)

  const { data, isLoading, isFetching, isError, error } = useQuery({
    queryKey: ['admin-stock-opnames', filters],
    queryFn: () =>
      getAdminStockOpnames({
        page: filters.page,
        per_page: 10,
        search: filters.search || undefined,
        status: filters.status !== 'all' ? filters.status : undefined,
      }),
  })

  const { data: options, isLoading: isOptionsLoading } = useQuery({
    queryKey: ['admin-stock-opname-options'],
    queryFn: getAdminStockOpnameOptions,
  })

  const stockOpnames = useMemo(() => data?.data || [], [data?.data])
  const products = useMemo(() => options?.products || [], [options?.products])
  const selectedStockOpname = useMemo(
    () => stockOpnames.find((item) => item.id === editingId) || null,
    [editingId, stockOpnames]
  )
  const isApplied = selectedStockOpname?.status === 'applied'

  const saveMutation = useMutation({
    mutationFn: (payload) => (editingId ? updateAdminStockOpname(editingId, payload) : createAdminStockOpname(payload)),
    onSuccess: (result) => {
      toast.success(editingId ? 'Draft stock opname diperbarui' : 'Draft stock opname berhasil dibuat')
      queryClient.invalidateQueries({ queryKey: ['admin-stock-opnames'] })
      startEdit(result)
    },
    onError: (mutationError) => {
      toast.error(resolveErrorMessage(mutationError, editingId ? 'Draft stock opname gagal diperbarui' : 'Draft stock opname gagal dibuat'))
    },
  })

  const applyMutation = useMutation({
    mutationFn: (id) => applyAdminStockOpname(id),
    onSuccess: (result) => {
      toast.success('Stock opname berhasil diaplikasikan ke stok sistem')
      queryClient.invalidateQueries({ queryKey: ['admin-stock-opnames'] })
      queryClient.invalidateQueries({ queryKey: ['admin-stock-opname-options'] })
      queryClient.invalidateQueries({ queryKey: ['admin-inventory-summary'] })
      queryClient.invalidateQueries({ queryKey: ['admin-inventory-movements'] })
      queryClient.invalidateQueries({ queryKey: ['admin-inventory-low-stock'] })
      startEdit(result)
    },
    onError: (mutationError) => {
      toast.error(resolveErrorMessage(mutationError, 'Stock opname belum bisa diaplikasikan'))
    },
  })

  function resetForm() {
    setMode('create')
    setEditingId(null)
    setForm(DEFAULT_FORM)
  }

  function startEdit(stockOpname) {
    setMode('edit')
    setEditingId(stockOpname.id)
    setForm({
      notes: stockOpname.notes || '',
      items: stockOpname.items?.length
        ? stockOpname.items.map((item) => ({
            target_type: item.variant_id ? 'variant' : 'product',
            product_id: String(item.product_id || ''),
            variant_id: String(item.variant_id || ''),
            counted_stock: String(item.counted_stock ?? 0),
            notes: item.notes || '',
            system_stock: String(item.system_stock ?? 0),
          }))
        : [DEFAULT_ITEM],
    })
  }

  function getSnapshotStock(targetType, productId, variantId) {
    const product = products.find((item) => String(item.id) === String(productId))
    if (!product) return ''

    if (targetType === 'variant') {
      const variant = (product.variants || []).find((item) => String(item.id) === String(variantId))
      return variant ? String(variant.stock ?? 0) : ''
    }

    return String(product.stock ?? 0)
  }

  function addItemRow() {
    setForm((current) => ({
      ...current,
      items: [...current.items, { ...DEFAULT_ITEM }],
    }))
  }

  function updateItem(index, key, value) {
    setForm((current) => ({
      ...current,
      items: current.items.map((item, itemIndex) => {
        if (itemIndex !== index) return item

        if (key === 'target_type') {
          const nextTargetType = value === 'variant' ? 'variant' : 'product'
          return {
            ...item,
            target_type: nextTargetType,
            variant_id: nextTargetType === 'product' ? '' : item.variant_id,
            system_stock: getSnapshotStock(nextTargetType, item.product_id, nextTargetType === 'variant' ? item.variant_id : ''),
          }
        }

        if (key === 'product_id') {
          return {
            ...item,
            product_id: value,
            variant_id: '',
            system_stock: getSnapshotStock(item.target_type, value, ''),
          }
        }

        if (key === 'variant_id') {
          return {
            ...item,
            variant_id: value,
            system_stock: getSnapshotStock(item.target_type, item.product_id, value),
          }
        }

        return { ...item, [key]: value }
      }),
    }))
  }

  function removeItem(index) {
    setForm((current) => ({
      ...current,
      items: current.items.length > 1 ? current.items.filter((_, itemIndex) => itemIndex !== index) : current.items,
    }))
  }

  function handleSubmit(event) {
    event.preventDefault()
    saveMutation.mutate(form)
  }

  const draftCount = stockOpnames.filter((item) => item.status === 'draft').length
  const appliedCount = stockOpnames.filter((item) => item.status === 'applied').length
  const totalCheckedItems = stockOpnames.reduce((sum, item) => sum + Number(item.items_count || 0), 0)
  const totalDelta = stockOpnames.reduce((sum, item) => sum + Number(item.total_difference || 0), 0)

  return (
    <section className="admin-page">
      <AdminPageHeader
        kicker="Audit stok fisik"
        title="Stock opname"
        note="Buat draft hitung fisik, cek selisihnya, lalu apply sekali agar stok sistem dan histori adjustment tetap konsisten."
        meta={`${data?.total || 0} sesi opname`}
        action={(
          <Button size="sm" className={ADMIN_BUTTON_CLASS} iconLeft={<Plus size={15} />} onClick={resetForm}>
            Sesi baru
          </Button>
        )}
      />

      <div className="grid gap-3 sm:grid-cols-4">
        <AdminStatCard label="Total sesi" value={isLoading ? '...' : data?.total || 0} />
        <AdminStatCard label="Draft" value={isLoading ? '...' : draftCount} />
        <AdminStatCard label="Applied" value={isLoading ? '...' : appliedCount} />
        <AdminStatCard label="Item dicek" value={isLoading ? '...' : totalCheckedItems} hint={`Delta halaman ini: ${formatDifference(totalDelta)}`} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.45fr)_26rem]">
        <AdminPanel>
          <div className="border-b border-surface-200 px-4 py-4">
            <div className="admin-toolbar-grid">
              <AdminSearchField
                value={filters.search}
                onChange={(event) => setFilters((current) => ({ ...current, page: 1, search: event.target.value }))}
                placeholder="Cari nomor opname / item / SKU"
              />

              <select
                value={filters.status}
                onChange={(event) => setFilters((current) => ({ ...current, page: 1, status: event.target.value }))}
                className={`${ADMIN_SELECT_CLASS} min-w-0`}
              >
                <option value="all">Semua status</option>
                <option value="draft">Draft</option>
                <option value="applied">Applied</option>
              </select>

              <div />

              <Button
                variant="outline"
                size="sm"
                className={`${ADMIN_BUTTON_CLASS} w-full justify-center xl:w-auto`}
                iconLeft={<RefreshCcw size={14} />}
                onClick={() => {
                  queryClient.invalidateQueries({ queryKey: ['admin-stock-opnames'] })
                  queryClient.invalidateQueries({ queryKey: ['admin-stock-opname-options'] })
                }}
              >
                Muat ulang
              </Button>
            </div>
          </div>

          {isFetching && !isLoading && (
            <div className="border-b border-surface-200 px-4 py-3 text-sm text-ink-500">
              Memperbarui sesi stock opname...
            </div>
          )}

          {isError && (
            <div className="border-b border-danger-100 bg-danger-50 px-4 py-3 text-sm text-danger-600">
              {resolveErrorMessage(error, 'Sesi stock opname belum bisa dimuat.')}
            </div>
          )}

          <div className="px-4 py-4">
            <div className="admin-table-shell">
              <div className="admin-table-head xl:grid-cols-[0.56fr_1.18fr_0.88fr_0.9fr_0.86fr]">
                <span className="admin-table-label">Aksi</span>
                <span className="admin-table-label">Sesi</span>
                <span className="admin-table-label">Status</span>
                <span className="admin-table-label">Selisih</span>
                <span className="admin-table-label">Aktivitas</span>
              </div>

              <div className="admin-table-body">
                {isLoading ? (
                  <div className="px-4 py-8 text-sm text-ink-500">Memuat sesi stock opname...</div>
                ) : stockOpnames.length > 0 ? (
                  stockOpnames.map((stockOpname) => (
                    <div
                      key={stockOpname.id}
                      className={`admin-table-row xl:grid-cols-[0.56fr_1.18fr_0.88fr_0.9fr_0.86fr] xl:items-start ${
                        editingId === stockOpname.id ? 'bg-brand-50/50 ring-1 ring-inset ring-brand-200' : ''
                      }`}
                    >
                      <div className="admin-table-actions">
                        <p className="admin-mobile-label">Aksi</p>
                        <AdminTableActionButton tone="muted" iconLeft={<Pencil size={13} />} onClick={() => startEdit(stockOpname)}>
                          Edit
                        </AdminTableActionButton>
                      </div>

                      <div className="admin-table-cell">
                        <p className="admin-mobile-label">Sesi</p>
                        <p className="admin-row-title">{stockOpname.opname_number}</p>
                        <p className="admin-row-subtitle mt-1">{stockOpname.items_count} item | {stockOpname.notes || 'Tanpa catatan sesi'}</p>
                      </div>

                      <div className="admin-table-cell">
                        <p className="admin-mobile-label">Status</p>
                        <span className={stockOpname.status === 'applied' ? 'admin-status-pill admin-status-active' : 'admin-status-pill border-warning-100 bg-warning-50 text-warning-700'}>
                          {STATUS_LABELS[stockOpname.status] || stockOpname.status}
                        </span>
                        <p className="admin-row-subtitle mt-2">
                          {stockOpname.applied_at ? `Applied ${formatWibDateTimeWithZone(stockOpname.applied_at)}` : 'Belum diaplikasikan'}
                        </p>
                      </div>

                      <div className="admin-table-cell">
                        <p className="admin-mobile-label">Selisih</p>
                        <div className="admin-table-summary">
                          <p><strong>{formatDifference(stockOpname.total_difference)}</strong></p>
                          <p>Sistem {stockOpname.total_system_stock} | Fisik {stockOpname.total_counted_stock}</p>
                        </div>
                      </div>

                      <div className="admin-table-cell">
                        <p className="admin-mobile-label">Aktivitas</p>
                        <AdminAuditMeta date={stockOpname.created_at} actorName={stockOpname.created_by_name} fallbackActor="Admin belum tercatat" />
                      </div>
                    </div>
                  ))
                ) : (
                  <AdminEmptyState title="Belum ada sesi stock opname" description="Mulai dari draft sesi pertama untuk cocokkan stok fisik dengan stok sistem." />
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
        </AdminPanel>

        <AdminPanel className="admin-editor-panel">
          <form onSubmit={handleSubmit}>
            <div className="admin-panel-section">
              <AdminSectionHeader
                title={mode === 'edit' ? 'Edit draft opname' : 'Buat draft opname'}
                description="Pilih item yang dihitung, isi stok fisik, lalu simpan dulu sebagai draft sebelum apply."
                action={<AdminStatusBadge variant="soft">{mode === 'edit' ? 'Mode edit' : 'Draft baru'}</AdminStatusBadge>}
              />
            </div>

            <div className="admin-form-grid">
              <AdminNote title={mode === 'edit' ? 'Draft opname terpilih' : 'Keterangan stock opname'}>
                {mode === 'edit'
                  ? 'Panel ini khusus untuk merapikan draft hitung fisik. Aksi apply tetap dipisahkan di footer supaya tidak tercampur dengan input data.'
                  : 'Buat draft dulu, cek selisihnya, lalu apply hanya setelah angka fisik sudah benar.'}
              </AdminNote>

              <div className="grid gap-3 sm:grid-cols-2">
                <AdminReadonlyField
                  label="Mode panel"
                  value={mode === 'edit' ? 'Edit draft opname' : 'Buat draft opname'}
                  helper={selectedStockOpname?.opname_number || 'Nomor sesi dibuat setelah disimpan'}
                />
                <AdminReadonlyField
                  label="Status draft"
                  value={selectedStockOpname ? STATUS_LABELS[selectedStockOpname.status] || selectedStockOpname.status : 'Draft'}
                  helper={isApplied ? 'Data terkunci karena sudah diaplikasikan' : 'Masih bisa diperbarui sebelum apply'}
                />
              </div>

              {selectedStockOpname && (
                <AdminNote>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="admin-row-title">{selectedStockOpname.opname_number}</p>
                      <p className="admin-row-subtitle mt-1">{selectedStockOpname.notes || 'Tanpa catatan sesi'}</p>
                    </div>
                    <span className={selectedStockOpname.status === 'applied' ? 'admin-status-pill admin-status-active' : 'admin-status-pill border-warning-100 bg-warning-50 text-warning-700'}>
                      {STATUS_LABELS[selectedStockOpname.status] || selectedStockOpname.status}
                    </span>
                  </div>
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    <AdminReadonlyField label="Item dicek" value={selectedStockOpname.items_count} />
                    <AdminReadonlyField label="Stok sistem" value={selectedStockOpname.total_system_stock} />
                    <AdminReadonlyField label="Hitung fisik" value={selectedStockOpname.total_counted_stock} />
                    <AdminReadonlyField label="Selisih" value={formatDifference(selectedStockOpname.total_difference)} />
                  </div>
                </AdminNote>
              )}

              {isApplied && (
                <AdminNote tone="success">
                  <p>Sesi ini sudah diaplikasikan. Draft sudah terkunci agar histori adjustment tetap aman.</p>
                </AdminNote>
              )}

              {!isApplied && mode === 'edit' && (
                <AdminNote tone="warning">
                  <p>Saat Anda klik apply, sistem akan menolak jika stok item sudah berubah sejak draft ini terakhir disimpan. Itu sengaja untuk mencegah adjustment dari snapshot yang stale.</p>
                </AdminNote>
              )}

              <AdminFormField label="Catatan sesi">
                <textarea
                  value={form.notes}
                  onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))}
                  rows={3}
                  disabled={isApplied}
                  className="w-full rounded-lg border border-surface-200 px-3 py-2.5 text-sm text-ink-900 outline-none transition focus:border-brand-300 focus:ring-2 focus:ring-brand-100 disabled:bg-surface-50"
                />
              </AdminFormField>

              <AdminNote title="Item dihitung">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs text-ink-500">Satu item hanya boleh muncul sekali dalam satu sesi opname.</p>
                  </div>
                  <Button type="button" variant="outline" size="sm" className={ADMIN_BUTTON_CLASS} iconLeft={<Plus size={14} />} onClick={addItemRow} disabled={isApplied}>
                    Tambah item
                  </Button>
                </div>

                <div className="space-y-4">
                  {form.items.map((item, index) => {
                    const product = products.find((entry) => String(entry.id) === String(item.product_id)) || null
                    const variants = product?.variants || []
                    const variant = variants.find((entry) => String(entry.id) === String(item.variant_id)) || null
                    const supplierName = variant?.primary_supplier_name || product?.primary_supplier_name || '-'
                    const snapshotStock = item.system_stock !== '' ? Number(item.system_stock || 0) : Number(getSnapshotStock(item.target_type, item.product_id, item.variant_id) || 0)
                    const countedStock = Number(item.counted_stock || 0)
                    const difference = countedStock - snapshotStock

                    return (
                      <div key={`${index}-${item.product_id}-${item.variant_id || 'product'}`} className="rounded-lg border border-surface-200 bg-white p-3">
                        <div className="mb-3 grid gap-3 sm:grid-cols-2">
                          <AdminReadonlyField
                            label="Target item"
                            value={item.target_type === 'variant' ? variant?.shade_name || '-' : product?.name || '-'}
                            helper={item.target_type === 'variant' ? variant?.sku || 'Variant belum dipilih' : product?.sku || 'Produk belum dipilih'}
                          />
                          <AdminReadonlyField
                            label="Ringkasan selisih"
                            value={formatDifference(difference)}
                            helper={`Snapshot ${snapshotStock} | Supplier ${supplierName}`}
                          />
                        </div>

                        <div className="grid gap-4">
                          <div className="grid gap-4 sm:grid-cols-2">
                            <AdminFormField label="Tipe item">
                              <select
                                value={item.target_type}
                                onChange={(event) => updateItem(index, 'target_type', event.target.value)}
                                className={ADMIN_SELECT_CLASS}
                                disabled={isApplied}
                              >
                                <option value="product">Produk</option>
                                <option value="variant">Variant</option>
                              </select>
                            </AdminFormField>

                            <AdminFormField label="Produk">
                              <select
                                value={item.product_id}
                                onChange={(event) => updateItem(index, 'product_id', event.target.value)}
                                className={ADMIN_SELECT_CLASS}
                                disabled={isApplied}
                                required
                              >
                                <option value="">Pilih produk</option>
                                {products.map((productItem) => (
                                  <option key={productItem.id} value={productItem.id}>
                                    {productItem.name}
                                  </option>
                                ))}
                              </select>
                            </AdminFormField>
                          </div>

                          {item.target_type === 'variant' && (
                            <AdminFormField label="Shade / variant">
                              <select
                                value={item.variant_id}
                                onChange={(event) => updateItem(index, 'variant_id', event.target.value)}
                                className={ADMIN_SELECT_CLASS}
                                disabled={isApplied}
                                required
                              >
                                <option value="">Pilih shade</option>
                                {variants.map((variantItem) => (
                                  <option key={variantItem.id} value={variantItem.id}>
                                    {variantItem.shade_name} {variantItem.sku ? `(${variantItem.sku})` : ''}
                                  </option>
                                ))}
                              </select>
                            </AdminFormField>
                          )}

                          <div className="grid gap-4 sm:grid-cols-2">
                            <AdminFormField label="Stok fisik terhitung">
                              <Input
                                type="number"
                                min="0"
                                value={item.counted_stock}
                                onChange={(event) => updateItem(index, 'counted_stock', event.target.value)}
                                disabled={isApplied}
                                required
                              />
                            </AdminFormField>
                            <AdminFormField label="Catatan item">
                              <Input
                                value={item.notes}
                                onChange={(event) => updateItem(index, 'notes', event.target.value)}
                                disabled={isApplied}
                                placeholder="Opsional"
                              />
                            </AdminFormField>
                          </div>

                          <div className="rounded-lg border border-surface-200 bg-surface-50 px-3 py-3">
                            <div className="grid gap-2 text-sm text-ink-600">
                              <div className="flex items-start justify-between gap-3">
                                <span>Snapshot stok sistem</span>
                                <strong className="text-ink-900">{snapshotStock}</strong>
                              </div>
                              <div className="flex items-start justify-between gap-3">
                                <span>Supplier</span>
                                <strong className="text-ink-900">{supplierName}</strong>
                              </div>
                              <div className="flex items-start justify-between gap-3">
                                <span>Selisih</span>
                                <strong className={difference > 0 ? 'text-success-700' : difference < 0 ? 'text-danger-600' : 'text-ink-900'}>
                                  {formatDifference(difference)}
                                </strong>
                              </div>
                            </div>
                          </div>

                          <div className="flex justify-start">
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className={ADMIN_BUTTON_CLASS}
                              onClick={() => removeItem(index)}
                              disabled={isApplied || form.items.length <= 1}
                            >
                              Hapus item
                            </Button>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </AdminNote>
            </div>

            <AdminFormActions
              title={isApplied ? 'Draft sudah diterapkan' : mode === 'edit' ? 'Simpan draft stock opname' : 'Buat draft stock opname'}
              note={isApplied ? 'Dokumen ini sudah masuk ke stok, jadi area ini tinggal dipakai untuk cek atau mulai draft baru.' : 'Simpan draft dulu sebelum apply ke stok agar hasil hitung bisa dicek tim operasional.'}
              primaryAction={!isApplied ? (
                <Button type="submit" size="sm" className={ADMIN_BUTTON_CLASS} disabled={saveMutation.isPending || isOptionsLoading}>
                  {saveMutation.isPending ? 'Menyimpan...' : mode === 'edit' ? 'Simpan draft' : 'Buat draft'}
                </Button>
              ) : null}
              secondaryAction={!isApplied && mode === 'edit' && editingId ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className={ADMIN_BUTTON_CLASS}
                  iconLeft={<CheckCheck size={14} />}
                  onClick={() => applyMutation.mutate(editingId)}
                  disabled={applyMutation.isPending || saveMutation.isPending}
                >
                  {applyMutation.isPending ? 'Menerapkan...' : 'Terapkan ke stok'}
                </Button>
              ) : null}
              tertiaryAction={(
                <Button type="button" variant="secondary" size="sm" className={ADMIN_BUTTON_CLASS} onClick={resetForm} disabled={saveMutation.isPending || applyMutation.isPending}>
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

function formatDifference(value) {
  const amount = Number(value || 0)
  if (amount > 0) return `+${amount}`
  return String(amount)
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
