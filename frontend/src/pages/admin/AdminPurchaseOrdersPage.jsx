import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Pencil, Plus, RefreshCcw } from 'lucide-react'
import toast from 'react-hot-toast'
import {
  createAdminPurchaseOrder,
  getAdminPurchaseOrderAnalytics,
  getAdminPurchaseOrderOptions,
  getAdminPurchaseOrders,
  receiveAdminPurchaseOrder,
  updateAdminPurchaseOrder,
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

const DEFAULT_ITEM = {
  id: null,
  target_type: 'product',
  product_id: '',
  variant_id: '',
  qty_ordered: '1',
  unit_cost: '',
}

const DEFAULT_FORM = {
  supplier_id: '',
  status: 'submitted',
  ordered_at: '',
  expected_at: '',
  notes: '',
  items: [DEFAULT_ITEM],
}

const STATUS_LABELS = {
  draft: 'Draft',
  submitted: 'Submitted',
  partially_received: 'Partially received',
  received: 'Received',
  cancelled: 'Cancelled',
}

export default function AdminPurchaseOrdersPage() {
  const queryClient = useQueryClient()
  const [filters, setFilters] = useState({ search: '', status: 'all', supplier_id: '', page: 1 })
  const [mode, setMode] = useState('create')
  const [editingId, setEditingId] = useState(null)
  const [form, setForm] = useState(DEFAULT_FORM)
  const [receiveNotes, setReceiveNotes] = useState('')
  const [receiveDrafts, setReceiveDrafts] = useState({})

  const { data, isLoading, isFetching, isError, error } = useQuery({
    queryKey: ['admin-purchase-orders', filters],
    queryFn: () =>
      getAdminPurchaseOrders({
        page: filters.page,
        per_page: 10,
        search: filters.search || undefined,
        status: filters.status !== 'all' ? filters.status : undefined,
        supplier_id: filters.supplier_id || undefined,
      }),
  })

  const { data: options, isLoading: isOptionsLoading } = useQuery({
    queryKey: ['admin-purchase-order-options'],
    queryFn: getAdminPurchaseOrderOptions,
  })

  const { data: analytics, isLoading: isAnalyticsLoading } = useQuery({
    queryKey: ['admin-purchase-order-analytics', filters.supplier_id || 'all'],
    queryFn: () => getAdminPurchaseOrderAnalytics({ supplier_id: filters.supplier_id || undefined }),
  })

  const purchaseOrders = useMemo(() => data?.data || [], [data?.data])
  const suppliers = useMemo(() => options?.suppliers || [], [options?.suppliers])
  const products = useMemo(() => options?.products || [], [options?.products])
  const statuses = useMemo(() => options?.statuses || [], [options?.statuses])
  const selectedPurchaseOrder = useMemo(
    () => purchaseOrders.find((item) => item.id === editingId) || null,
    [editingId, purchaseOrders]
  )
  const isLockedAfterReceive = Boolean(selectedPurchaseOrder?.has_received_items)

  const saveMutation = useMutation({
    mutationFn: (payload) => (editingId ? updateAdminPurchaseOrder(editingId, payload) : createAdminPurchaseOrder(payload)),
    onSuccess: (result) => {
      toast.success(editingId ? 'Purchase order diperbarui' : 'Purchase order berhasil dibuat')
      queryClient.invalidateQueries({ queryKey: ['admin-purchase-orders'] })
      startEdit(result)
    },
    onError: (mutationError) => {
      toast.error(resolveErrorMessage(mutationError, editingId ? 'Gagal memperbarui purchase order' : 'Gagal membuat purchase order'))
    },
  })

  const receiveMutation = useMutation({
    mutationFn: ({ id, payload }) => receiveAdminPurchaseOrder(id, payload),
    onSuccess: (result) => {
      toast.success('Receiving berhasil disimpan')
      setReceiveNotes('')
      setReceiveDrafts({})
      queryClient.invalidateQueries({ queryKey: ['admin-purchase-orders'] })
      queryClient.invalidateQueries({ queryKey: ['admin-purchase-order-analytics'] })
      queryClient.invalidateQueries({ queryKey: ['admin-inventory-summary'] })
      queryClient.invalidateQueries({ queryKey: ['admin-inventory-movements'] })
      queryClient.invalidateQueries({ queryKey: ['admin-inventory-low-stock'] })
      startEdit(result)
    },
    onError: (mutationError) => {
      toast.error(resolveErrorMessage(mutationError, 'Receiving purchase order gagal disimpan'))
    },
  })

  function resetForm() {
    setMode('create')
    setEditingId(null)
    setReceiveNotes('')
    setReceiveDrafts({})
    setForm(DEFAULT_FORM)
  }

  function startEdit(purchaseOrder) {
    setMode('edit')
    setEditingId(purchaseOrder.id)
    setReceiveNotes('')
    setReceiveDrafts({})
    setForm({
      supplier_id: String(purchaseOrder.supplier_id || ''),
      status: purchaseOrder.status || 'submitted',
      ordered_at: purchaseOrder.ordered_at || '',
      expected_at: purchaseOrder.expected_at || '',
      notes: purchaseOrder.notes || '',
      items: purchaseOrder.items?.length
        ? purchaseOrder.items.map((item) => ({
            id: item.id,
            target_type: item.variant_id ? 'variant' : 'product',
            product_id: String(item.product_id || ''),
            variant_id: String(item.variant_id || ''),
            qty_ordered: String(item.qty_ordered || 0),
            unit_cost: item.unit_cost === 0 ? '' : String(item.unit_cost),
          }))
        : [DEFAULT_ITEM],
    })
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

        if (key === 'target_type' && value === 'product') {
          return { ...item, target_type: value, variant_id: '' }
        }

        if (key === 'product_id') {
          return { ...item, product_id: value, variant_id: '' }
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

  function handleReceiveSubmit(event) {
    event.preventDefault()
    if (!selectedPurchaseOrder) return

    const items = selectedPurchaseOrder.items
      .filter((item) => item.qty_remaining > 0)
      .map((item) => ({
        id: item.id,
        qty_received: Number(receiveDrafts[item.id] || 0),
      }))
      .filter((item) => item.qty_received > 0)

    if (!items.length) {
      toast.error('Isi minimal satu qty receive.')
      return
    }

    receiveMutation.mutate({
      id: selectedPurchaseOrder.id,
      payload: {
        items,
        notes: receiveNotes,
      },
    })
  }

  const submittedCount = purchaseOrders.filter((item) => item.status === 'submitted').length
  const partialCount = purchaseOrders.filter((item) => item.status === 'partially_received').length
  const completedCount = purchaseOrders.filter((item) => item.status === 'received').length

  return (
    <section className="admin-page">
      <AdminPageHeader
        kicker="Pengadaan"
        title="Purchase order"
        note="PO sekarang sudah nyambung ke supplier, receiving, dan penambahan stok otomatis ke riwayat stok."
        meta={`${data?.total || 0} PO`}
        action={(
          <Button size="sm" className={ADMIN_BUTTON_CLASS} iconLeft={<Plus size={15} />} onClick={resetForm}>
            Buat PO
          </Button>
        )}
      />

      <div className="grid gap-3 sm:grid-cols-4">
        <AdminStatCard label="Total PO" value={isLoading ? '...' : data?.total || 0} />
        <AdminStatCard label="Dikirim" value={isLoading ? '...' : submittedCount} />
        <AdminStatCard label="Parsial" value={isLoading ? '...' : partialCount} />
        <AdminStatCard label="Diterima" value={isLoading ? '...' : completedCount} />
      </div>

      <div className="grid gap-3 sm:grid-cols-4">
        <AdminStatCard label="Unit diterima" value={isAnalyticsLoading ? '...' : analytics?.total_received_units || 0} />
        <AdminStatCard label="Total belanja" value={isAnalyticsLoading ? '...' : formatRp(analytics?.total_spend || 0)} />
        <AdminStatCard label="Rata-rata/unit" value={isAnalyticsLoading ? '...' : formatRp(analytics?.average_unit_cost || 0)} />
        <AdminStatCard label="Supplier aktif" value={isAnalyticsLoading ? '...' : analytics?.active_suppliers || 0} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.45fr)_26rem]">
        <AdminPanel>
          <div className="border-b border-surface-200 px-4 py-4">
            <div className="admin-toolbar-grid">
              <AdminSearchField
                value={filters.search}
                onChange={(event) => setFilters((current) => ({ ...current, page: 1, search: event.target.value }))}
                placeholder="Cari nomor PO / supplier"
              />

              <select
                value={filters.status}
                onChange={(event) => setFilters((current) => ({ ...current, page: 1, status: event.target.value }))}
                className={`${ADMIN_SELECT_CLASS} min-w-0`}
              >
                <option value="all">Semua status</option>
                {statuses.map((status) => (
                  <option key={status} value={status}>
                    {STATUS_LABELS[status] || status}
                  </option>
                ))}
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
                onClick={() => queryClient.invalidateQueries({ queryKey: ['admin-purchase-orders'] })}
              >
                Muat ulang
              </Button>
            </div>
          </div>

          {isFetching && !isLoading && (
            <div className="border-b border-surface-200 px-4 py-3 text-sm text-ink-500">
              Memperbarui daftar purchase order...
            </div>
          )}

          {isError && (
            <div className="border-b border-danger-100 bg-danger-50 px-4 py-3 text-sm text-danger-600">
              {resolveErrorMessage(error, 'Purchase order belum bisa dimuat.')}
            </div>
          )}

          <div className="px-4 py-4">
            <div className="admin-table-shell">
              <div className="admin-table-head xl:grid-cols-[0.56fr_1.2fr_1fr_0.82fr_0.86fr]">
                <span className="admin-table-label">Aksi</span>
                <span className="admin-table-label">PO</span>
                <span className="admin-table-label">Supplier</span>
                <span className="admin-table-label">Status</span>
                <span className="admin-table-label">Aktivitas</span>
              </div>

              <div className="admin-table-body">
                {isLoading ? (
                  <div className="px-4 py-8 text-sm text-ink-500">Memuat purchase order...</div>
                ) : purchaseOrders.length > 0 ? (
                  purchaseOrders.map((purchaseOrder) => (
                    <div
                      key={purchaseOrder.id}
                      className={`admin-table-row xl:grid-cols-[0.56fr_1.2fr_1fr_0.82fr_0.86fr] xl:items-start ${
                        editingId === purchaseOrder.id ? 'bg-brand-50/50 ring-1 ring-inset ring-brand-200' : ''
                      }`}
                    >
                      <div className="admin-table-actions">
                        <p className="admin-mobile-label">Aksi</p>
                        <AdminTableActionButton tone="muted" iconLeft={<Pencil size={13} />} onClick={() => startEdit(purchaseOrder)}>
                          Edit
                        </AdminTableActionButton>
                      </div>

                      <div className="admin-table-cell">
                        <p className="admin-mobile-label">PO</p>
                        <p className="admin-row-title">{purchaseOrder.po_number}</p>
                        <p className="admin-row-subtitle mt-1">{purchaseOrder.items.length} item | target {purchaseOrder.expected_at || '-'}</p>
                      </div>

                      <div className="admin-table-cell">
                        <p className="admin-mobile-label">Supplier</p>
                        <div className="admin-table-summary">
                          <p><strong>Nama:</strong> {purchaseOrder.supplier_name || '-'}</p>
                          <p><strong>Kode:</strong> {purchaseOrder.supplier_code || '-'}</p>
                        </div>
                      </div>

                      <div className="admin-table-cell">
                        <p className="admin-mobile-label">Status</p>
                        <div className="admin-table-summary">
                          <p><strong>{STATUS_LABELS[purchaseOrder.status] || purchaseOrder.status}</strong></p>
                          <p>Ordered {purchaseOrder.total_ordered} | Received {purchaseOrder.total_received}</p>
                        </div>
                      </div>

                      <div className="admin-table-cell">
                        <p className="admin-mobile-label">Aktivitas</p>
                        <AdminAuditMeta date={purchaseOrder.created_at} actorName={purchaseOrder.created_by_name} fallbackActor="Admin belum tercatat" />
                      </div>
                    </div>
                  ))
                ) : (
                  <AdminEmptyState title="Belum ada purchase order" description="Mulai dari satu PO supplier agar proses restock mulai tertib dan bisa direceive ke stok." />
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
              title="Analitik harga beli"
              description="Ringkasan cepat untuk lihat item yang paling sering direceive dan supplier dengan spend terbesar."
            />
            <div className="mt-4 grid gap-4 lg:grid-cols-2">
              <AdminNote title="Item paling sering diterima">
                <div className="mt-3 space-y-3">
                  {analytics?.top_items?.length ? (
                    analytics.top_items.map((item) => (
                      <div key={`${item.type}-${item.variant_id || item.product_id}`} className="admin-split-row">
                        <div className="min-w-0">
                          <p className="admin-row-title">{item.label}</p>
                          <p className="admin-row-subtitle mt-1">{item.sku || item.type}</p>
                        </div>
                        <div className="admin-split-meta">
                          <p>{item.received_units} unit</p>
                          <p>{formatRp(item.avg_unit_cost || 0)}</p>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="text-sm text-ink-500">Belum ada data receive.</p>
                  )}
                </div>
              </AdminNote>

              <AdminNote title="Breakdown supplier">
                <div className="mt-3 space-y-3">
                  {analytics?.supplier_breakdown?.length ? (
                    analytics.supplier_breakdown.map((item) => (
                      <div key={item.supplier_id} className="admin-split-row">
                        <div className="min-w-0">
                          <p className="admin-row-title">{item.supplier_name || '-'}</p>
                          <p className="admin-row-subtitle mt-1">{item.supplier_code || '-'}</p>
                        </div>
                        <div className="admin-split-meta">
                          <p>{item.purchase_orders} PO</p>
                          <p>{formatRp(item.spend || 0)}</p>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="text-sm text-ink-500">Belum ada breakdown supplier.</p>
                  )}
                </div>
              </AdminNote>
            </div>
          </div>
        </AdminPanel>

        <AdminPanel className="admin-editor-panel">
          <form onSubmit={handleSubmit}>
            <div className="admin-panel-section">
              <AdminSectionHeader
                title={mode === 'edit' ? 'Edit PO' : 'Buat PO'}
                description="Tentukan supplier lalu pilih produk atau shade yang akan direstock."
                action={<AdminStatusBadge variant="soft">{mode === 'edit' ? 'Mode edit' : 'PO baru'}</AdminStatusBadge>}
              />
            </div>

            <div className="admin-form-grid">
              <AdminNote title={mode === 'edit' ? 'PO terpilih' : 'Keterangan PO'}>
                {mode === 'edit'
                  ? 'Gunakan panel ini untuk merapikan supplier, tanggal, dan item PO. Bagian receiving tetap dipisahkan agar aksi stok tidak tercampur dengan data draft.'
                  : 'Isi data inti purchase order terlebih dulu. Detail pembelian yang paling penting ada di supplier, tanggal, dan item yang direstock.'}
              </AdminNote>

              <div className="grid gap-3 sm:grid-cols-2">
                <AdminReadonlyField
                  label="Mode panel"
                  value={mode === 'edit' ? 'Edit PO' : 'Buat PO'}
                  helper={selectedPurchaseOrder?.po_number || 'Nomor PO akan dibuat setelah disimpan'}
                />
                <AdminReadonlyField
                  label="Status draft"
                  value={STATUS_LABELS[form.status] || form.status}
                  helper={isLockedAfterReceive ? 'Sebagian field dikunci karena sudah ada receiving' : 'Masih bisa diubah sebelum receiving'}
                />
              </div>

              {selectedPurchaseOrder && (
                <AdminNote>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="admin-row-title">{selectedPurchaseOrder.po_number}</p>
                      <p className="admin-row-subtitle mt-1">{selectedPurchaseOrder.supplier_name || '-'} | target datang {selectedPurchaseOrder.expected_at || '-'}</p>
                    </div>
                    <span className="admin-status-pill admin-status-inactive">
                      {STATUS_LABELS[selectedPurchaseOrder.status] || selectedPurchaseOrder.status}
                    </span>
                  </div>
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    <AdminReadonlyField label="Total ordered" value={selectedPurchaseOrder.total_ordered} />
                    <AdminReadonlyField label="Total received" value={selectedPurchaseOrder.total_received} />
                    <AdminReadonlyField label="Jumlah item" value={selectedPurchaseOrder.items.length} />
                    <AdminReadonlyField label="Catatan" value={selectedPurchaseOrder.notes || '-'} />
                  </div>
                </AdminNote>
              )}

              {isLockedAfterReceive && (
                <AdminNote tone="warning">
                  <p>PO ini sudah memiliki item yang diterima sebagian. Supplier dan target item yang sudah received sekarang dikunci agar histori stok dan costing tetap konsisten.</p>
                </AdminNote>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <AdminFormField label="Supplier">
                  <select
                    value={form.supplier_id}
                    onChange={(event) => setForm((current) => ({ ...current, supplier_id: event.target.value }))}
                    className={ADMIN_SELECT_CLASS}
                    disabled={isLockedAfterReceive}
                    required
                  >
                    <option value="">Pilih supplier</option>
                    {suppliers.map((supplier) => (
                      <option key={supplier.id} value={supplier.id}>
                        {supplier.name}
                      </option>
                    ))}
                  </select>
                </AdminFormField>

                <AdminFormField label="Status">
                  <select
                    value={form.status}
                    onChange={(event) => setForm((current) => ({ ...current, status: event.target.value }))}
                    className={ADMIN_SELECT_CLASS}
                  >
                    {statuses.map((status) => (
                      !isLockedAfterReceive || status !== 'cancelled' ? (
                      <option key={status} value={status}>
                        {STATUS_LABELS[status] || status}
                      </option>
                      ) : null
                    ))}
                  </select>
                </AdminFormField>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <AdminFormField label="Tanggal order">
                  <Input type="date" value={form.ordered_at} onChange={(event) => setForm((current) => ({ ...current, ordered_at: event.target.value }))} />
                </AdminFormField>
                <AdminFormField label="Estimasi datang">
                  <Input type="date" value={form.expected_at} onChange={(event) => setForm((current) => ({ ...current, expected_at: event.target.value }))} />
                </AdminFormField>
              </div>

              <AdminFormField label="Catatan">
                <textarea
                  value={form.notes}
                  onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))}
                  rows={3}
                  className="w-full rounded-lg border border-surface-200 px-3 py-2.5 text-sm text-ink-900 outline-none transition focus:border-brand-300 focus:ring-2 focus:ring-brand-100"
                />
              </AdminFormField>

              <AdminNote title="Item PO">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs text-ink-500">Tiap item bisa berupa produk utama atau shade varian.</p>
                  </div>
                  <Button type="button" variant="outline" size="sm" className={ADMIN_BUTTON_CLASS} iconLeft={<Plus size={14} />} onClick={addItemRow}>
                    Tambah item
                  </Button>
                </div>

                <div className="space-y-4">
                  {form.items.map((item, index) => {
                    const product = products.find((entry) => String(entry.id) === String(item.product_id)) || null
                    const variants = product?.variants || []
                    const existingReceivedItem = selectedPurchaseOrder?.items?.find((entry) => entry.id === item.id)
                    const lockItemTarget = Number(existingReceivedItem?.qty_received || 0) > 0
                    const selectedVariant = variants.find((entry) => String(entry.id) === String(item.variant_id)) || null

                    return (
                      <div key={`${item.id || 'new'}-${index}`} className="rounded-lg border border-surface-200 bg-white p-3">
                        <div className="mb-3 grid gap-3 sm:grid-cols-2">
                          <AdminReadonlyField
                            label="Target item"
                            value={item.target_type === 'variant' ? selectedVariant?.shade_name || '-' : product?.name || '-'}
                            helper={item.target_type === 'variant' ? selectedVariant?.sku || 'Varian belum dipilih' : product?.sku || 'Produk belum dipilih'}
                          />
                          <AdminReadonlyField
                            label="Status item"
                            value={lockItemTarget ? 'Terkunci' : 'Masih bisa diubah'}
                            helper={lockItemTarget ? 'Sudah ada jumlah diterima pada item ini' : 'Belum ada receiving pada item ini'}
                          />
                        </div>

                        <div className="grid gap-4">
                          <div className="grid gap-4 sm:grid-cols-2">
                            <AdminFormField label="Tipe item">
                              <select
                                value={item.target_type}
                                onChange={(event) => updateItem(index, 'target_type', event.target.value)}
                                className={ADMIN_SELECT_CLASS}
                                disabled={lockItemTarget}
                              >
                                <option value="product">Produk</option>
                                <option value="variant">Varian</option>
                              </select>
                            </AdminFormField>

                            <AdminFormField label="Produk">
                              <select
                                value={item.product_id}
                                onChange={(event) => updateItem(index, 'product_id', event.target.value)}
                                className={ADMIN_SELECT_CLASS}
                                disabled={lockItemTarget}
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
                            <AdminFormField label="Shade / varian">
                              <select
                                value={item.variant_id}
                                onChange={(event) => updateItem(index, 'variant_id', event.target.value)}
                                className={ADMIN_SELECT_CLASS}
                                disabled={lockItemTarget}
                                required
                              >
                                <option value="">Pilih shade</option>
                                {variants.map((variant) => (
                                  <option key={variant.id} value={variant.id}>
                                    {variant.shade_name} {variant.sku ? `(${variant.sku})` : ''}
                                  </option>
                                ))}
                              </select>
                            </AdminFormField>
                          )}

                          <div className="grid gap-4 sm:grid-cols-2">
                            <AdminFormField label="Qty order">
                              <Input
                                type="number"
                                min={Math.max(1, Number(existingReceivedItem?.qty_received || 0))}
                                value={item.qty_ordered}
                                onChange={(event) => updateItem(index, 'qty_ordered', event.target.value)}
                                required
                              />
                            </AdminFormField>
                            <AdminFormField label="Harga beli / unit">
                              <Input type="number" min="0" step="0.01" value={item.unit_cost} onChange={(event) => updateItem(index, 'unit_cost', event.target.value)} placeholder="Opsional" />
                            </AdminFormField>
                          </div>

                          <div className="flex justify-start">
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className={ADMIN_BUTTON_CLASS}
                              onClick={() => removeItem(index)}
                              disabled={form.items.length <= 1 || lockItemTarget}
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
              title={mode === 'edit' ? 'Simpan perubahan PO' : 'Buat draft PO'}
              note="Supplier, item, dan biaya beli pada draft ini akan dipakai untuk proses receiving berikutnya."
              primaryAction={(
                <Button type="submit" size="sm" className={ADMIN_BUTTON_CLASS} disabled={saveMutation.isPending || isOptionsLoading}>
                  {saveMutation.isPending ? 'Menyimpan...' : mode === 'edit' ? 'Simpan PO' : 'Buat PO'}
                </Button>
              )}
              secondaryAction={(
                <Button type="button" variant="secondary" size="sm" className={ADMIN_BUTTON_CLASS} onClick={resetForm} disabled={saveMutation.isPending}>
                  Reset form
                </Button>
              )}
            />
          </form>

          {selectedPurchaseOrder && selectedPurchaseOrder.status !== 'cancelled' && selectedPurchaseOrder.status !== 'received' && (
            <form onSubmit={handleReceiveSubmit} className="border-t border-surface-200">
              <div className="admin-panel-section">
                <AdminSectionHeader
                  title="Receiving barang"
                  description="Isi qty yang benar-benar datang. Sistem akan menambah stok dan mencatat riwayat stok otomatis."
                />
              </div>

              <div className="admin-form-grid">
                <AdminNote title="Keterangan receiving">
                  Isi hanya qty yang benar-benar datang sekarang. Ini murni aksi stok masuk, jadi saya pisahkan dari form draft PO supaya lebih aman discan.
                </AdminNote>

                {selectedPurchaseOrder.items
                  .filter((item) => item.qty_remaining > 0)
                  .map((item) => (
                    <div key={item.id} className="rounded-lg border border-surface-200 bg-surface-50/80 p-3">
                      <p className="admin-row-title">{item.target_label}</p>
                      <p className="admin-row-subtitle mt-1">Sisa receive: {item.qty_remaining}</p>
                      <div className="mt-3">
                        <AdminFormField label="Qty diterima sekarang">
                          <Input
                            type="number"
                            min="0"
                            max={item.qty_remaining}
                            value={receiveDrafts[item.id] ?? ''}
                            onChange={(event) => setReceiveDrafts((current) => ({ ...current, [item.id]: event.target.value }))}
                            placeholder="0"
                          />
                        </AdminFormField>
                      </div>
                    </div>
                  ))}

                <AdminFormField label="Catatan receiving">
                  <textarea
                    value={receiveNotes}
                    onChange={(event) => setReceiveNotes(event.target.value)}
                    rows={3}
                    className="w-full rounded-lg border border-surface-200 px-3 py-2.5 text-sm text-ink-900 outline-none transition focus:border-brand-300 focus:ring-2 focus:ring-brand-100"
                  />
                </AdminFormField>
              </div>

              <AdminFormActions
                title="Simpan receiving"
                note="Qty yang diisi di area ini langsung menambah stok masuk untuk item yang diterima."
                primaryAction={(
                  <Button type="submit" size="sm" className={ADMIN_BUTTON_CLASS} disabled={receiveMutation.isPending}>
                    {receiveMutation.isPending ? 'Menyimpan receiving...' : 'Simpan receiving'}
                  </Button>
                )}
              />
            </form>
          )}
        </AdminPanel>
      </div>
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
