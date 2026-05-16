import { useMemo, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ChevronDown, ChevronUp, Pencil, Plus, RefreshCcw, Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'
import {
  createAdminSupplier,
  deleteAdminSupplier,
  getAdminSuppliers,
  updateAdminSupplier,
} from '../../services/admin'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'
import {
  ADMIN_BUTTON_CLASS,
  ADMIN_SELECT_CLASS,
  AdminAuditMeta,
  AdminFormActions,
  AdminChoiceButton,
  AdminEmptyState,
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
import { cn } from '../../utils/cn'

const DEFAULT_FORM = {
  name: '',
  code: '',
  contact_person: '',
  email: '',
  phone: '',
  province: '',
  city: '',
  address: '',
  notes: '',
  is_active: true,
}

function CatalogLinkPreview({
  label,
  items,
  total,
  previewCount = 4,
  expanded = false,
  onToggle,
}) {
  const safeItems = Array.isArray(items) ? items : []
  const canExpand = safeItems.length > previewCount
  const visibleItems = expanded || !canExpand ? safeItems : safeItems.slice(0, previewCount)

  return (
    <div className="admin-table-summary">
      <p><strong>Total:</strong> {total}</p>
      <p className="admin-table-description">
        {visibleItems.length ? visibleItems.join(', ') : '-'}
      </p>
      {canExpand && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className={`${ADMIN_BUTTON_CLASS} mt-1 px-0 text-brand-600 hover:bg-transparent`}
          iconLeft={expanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          onClick={onToggle}
        >
          {expanded ? `Ringkas ${label.toLowerCase()}` : `Lihat semua ${label.toLowerCase()}`}
        </Button>
      )}
    </div>
  )
}

export default function AdminSuppliersPage() {
  const queryClient = useQueryClient()
  const rowRefs = useRef(new Map())
  const [filters, setFilters] = useState({ search: '', status: 'all', page: 1 })
  const [mode, setMode] = useState('create')
  const [editingId, setEditingId] = useState(null)
  const [form, setForm] = useState(DEFAULT_FORM)
  const [expandedCatalog, setExpandedCatalog] = useState({})

  const { data, isLoading, isFetching, isError, error } = useQuery({
    queryKey: ['admin-suppliers', filters],
    queryFn: () =>
      getAdminSuppliers({
        page: filters.page,
        per_page: 10,
        search: filters.search || undefined,
        status: filters.status !== 'all' ? filters.status : undefined,
      }),
  })

  const suppliers = useMemo(() => data?.data || [], [data?.data])
  const selectedSupplier = useMemo(
    () => suppliers.find((item) => item.id === editingId) || null,
    [editingId, suppliers]
  )
  const total = data?.total || 0
  const activeCount = suppliers.filter((item) => item.is_active).length
  const movementLinkedCount = suppliers.filter((item) => item.inventory_movements_count > 0).length
  const catalogLinkedCount = suppliers.filter((item) => item.linked_products_count > 0 || item.linked_variants_count > 0).length

  const saveMutation = useMutation({
    mutationFn: (payload) => (editingId ? updateAdminSupplier(editingId, payload) : createAdminSupplier(payload)),
    onSuccess: (result) => {
      toast.success(editingId ? 'Supplier berhasil diperbarui' : 'Supplier berhasil ditambahkan')
      queryClient.invalidateQueries({ queryKey: ['admin-suppliers'] })
      startEdit(result)
    },
    onError: (mutationError) => {
      toast.error(resolveErrorMessage(mutationError, editingId ? 'Gagal memperbarui supplier' : 'Gagal menambahkan supplier'))
    },
  })

  const deleteMutation = useMutation({
    mutationFn: deleteAdminSupplier,
    onSuccess: (_, deletedId) => {
      toast.success('Supplier berhasil dihapus')
      queryClient.invalidateQueries({ queryKey: ['admin-suppliers'] })
      if (editingId === deletedId) {
        resetForm()
      }
    },
    onError: (mutationError) => {
      toast.error(resolveErrorMessage(mutationError, 'Gagal menghapus supplier'))
    },
  })

  function resetForm() {
    setMode('create')
    setEditingId(null)
    setForm(DEFAULT_FORM)
  }

  function startEdit(supplier) {
    setMode('edit')
    setEditingId(supplier.id)
    setForm({
      name: supplier.name || '',
      code: supplier.code || '',
      contact_person: supplier.contact_person || '',
      email: supplier.email || '',
      phone: supplier.phone || '',
      province: supplier.province || '',
      city: supplier.city || '',
      address: supplier.address || '',
      notes: supplier.notes || '',
      is_active: Boolean(supplier.is_active),
    })
  }

  function handleSubmit(event) {
    event.preventDefault()
    saveMutation.mutate(form)
  }

  function handleDelete(supplier) {
    const confirmed = window.confirm(`Hapus supplier "${supplier.name}"?`)
    if (!confirmed) return
    deleteMutation.mutate(supplier.id)
  }

  function toggleCatalogSection(supplierId, section) {
    const key = `${supplierId}:${section}`
    setExpandedCatalog((current) => ({
      ...current,
      [key]: !current[key],
    }))
  }

  return (
    <section className="admin-page">
      <AdminPageHeader
        kicker="Operasional restock"
        title="Supplier"
        note="Supplier dipakai untuk restock, adjustment masuk, dan pondasi purchase order berikutnya."
        meta={`${total} supplier`}
        action={(
          <Button size="sm" className={ADMIN_BUTTON_CLASS} iconLeft={<Plus size={15} />} onClick={resetForm}>
            Tambah supplier
          </Button>
        )}
      />

      <div className="grid gap-3 sm:grid-cols-4">
        <AdminStatCard label="Total supplier" value={isLoading ? '...' : total} />
        <AdminStatCard label="Supplier aktif" value={isLoading ? '...' : activeCount} />
        <AdminStatCard label="Terhubung katalog" value={isLoading ? '...' : catalogLinkedCount} />
        <AdminStatCard label="Sudah dipakai movement" value={isLoading ? '...' : movementLinkedCount} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.4fr)_24rem]">
        <AdminPanel>
          <div className="border-b border-surface-200 px-4 py-4">
            <div className="admin-toolbar-grid">
              <AdminSearchField
                value={filters.search}
                onChange={(event) => setFilters((current) => ({ ...current, page: 1, search: event.target.value }))}
                placeholder="Cari supplier / kontak / kota"
              />

              <select
                value={filters.status}
                onChange={(event) => setFilters((current) => ({ ...current, page: 1, status: event.target.value }))}
                className={`${ADMIN_SELECT_CLASS} min-w-0 xl:w-[13rem]`}
              >
                <option value="all">Semua status</option>
                <option value="active">Aktif</option>
                <option value="inactive">Nonaktif</option>
              </select>

              <Button
                variant="outline"
                size="sm"
                className={`${ADMIN_BUTTON_CLASS} w-full justify-center xl:w-auto`}
                iconLeft={<RefreshCcw size={14} />}
                onClick={() => queryClient.invalidateQueries({ queryKey: ['admin-suppliers'] })}
              >
                Muat ulang
              </Button>
            </div>
          </div>

          {isFetching && !isLoading && (
            <div className="border-b border-surface-200 px-4 py-3 text-sm text-ink-500">
              Memperbarui data supplier...
            </div>
          )}

          {isError && (
            <div className="border-b border-danger-100 bg-danger-50 px-4 py-3 text-sm text-danger-600">
              {resolveErrorMessage(error, 'Data supplier belum bisa dimuat.')}
            </div>
          )}

          <div className="px-4 py-4">
            <div className="admin-table-shell">
              <div className="admin-table-head xl:grid-cols-[0.62fr_1.1fr_1fr_0.9fr_0.88fr]">
                <span className="admin-table-label">Aksi</span>
                <span className="admin-table-label">Supplier</span>
                <span className="admin-table-label">Kontak</span>
                <span className="admin-table-label">Keterkaitan</span>
                <span className="admin-table-label">Aktivitas</span>
              </div>

              <div className="admin-table-body">
                {isLoading ? (
                  <div className="px-4 py-8 text-sm text-ink-500">Memuat supplier...</div>
                ) : suppliers.length > 0 ? (
                  suppliers.map((supplier) => (
                    <div
                      key={supplier.id}
                      ref={(node) => {
                        if (supplier.id) {
                          if (node) {
                            rowRefs.current.set(supplier.id, node)
                          } else {
                            rowRefs.current.delete(supplier.id)
                          }
                        }
                      }}
                      className={cn(
                        'admin-table-row xl:grid-cols-[0.62fr_1.1fr_1fr_0.9fr_0.88fr] xl:items-start',
                        editingId === supplier.id && 'bg-brand-50/50 ring-1 ring-inset ring-brand-200'
                      )}
                    >
                      <div className="admin-table-actions">
                        <p className="admin-mobile-label">Aksi</p>
                        <AdminTableActionButton tone="muted" iconLeft={<Pencil size={13} />} onClick={() => startEdit(supplier)}>
                          Edit
                        </AdminTableActionButton>
                        <AdminTableActionButton tone="danger" iconLeft={<Trash2 size={13} />} onClick={() => handleDelete(supplier)}>
                          Hapus
                        </AdminTableActionButton>
                      </div>

                      <div className="admin-table-cell">
                        <p className="admin-mobile-label">Supplier</p>
                        <p className="admin-row-title">{supplier.name}</p>
                        <p className="admin-row-subtitle mt-1">{supplier.code || '-'}</p>
                        <div className="admin-status-cluster mt-2">
                          <span className={supplier.is_active ? 'admin-status-pill admin-status-active' : 'admin-status-pill admin-status-inactive'}>
                            {supplier.is_active ? 'Aktif' : 'Nonaktif'}
                          </span>
                          {(supplier.linked_products_count > 0 || supplier.linked_variants_count > 0) && (
                            <span className="admin-status-pill border-brand-100 bg-brand-50 text-brand-700">
                              Terhubung katalog
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="admin-table-cell">
                        <p className="admin-mobile-label">Kontak</p>
                        <div className="admin-table-summary">
                          <p><strong>PIC:</strong> {supplier.contact_person || '-'}</p>
                          <p><strong>Telepon:</strong> {supplier.phone || '-'}</p>
                          <p><strong>Area:</strong> {[supplier.city, supplier.province].filter(Boolean).join(', ') || '-'}</p>
                        </div>
                      </div>

                      <div className="admin-table-cell">
                        <p className="admin-mobile-label">Keterkaitan</p>
                        <div className="admin-table-summary">
                          <p><strong>Tautan katalog:</strong> {supplier.linked_products_count} produk | {supplier.linked_variants_count} varian | {supplier.linked_brands_count} brand</p>
                          <p><strong>Pergerakan:</strong> {supplier.inventory_movements_count}</p>
                          <p><strong>Langsung / turunan:</strong> {supplier.direct_products_count} | {supplier.inherited_variants_count}</p>
                        </div>
                      </div>

                      <div className="admin-table-cell">
                        <p className="admin-mobile-label">Aktivitas</p>
                        <AdminAuditMeta date={supplier.updated_at} actorName={supplier.updated_by_name} fallbackActor="Belum ada update admin" />
                      </div>
                    </div>
                  ))
                ) : (
                  <AdminEmptyState title="Belum ada supplier" description="Mulai dari supplier utama agar restock dan stok masuk punya referensi yang jelas." />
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
                title={mode === 'edit' ? 'Edit supplier' : 'Tambah supplier'}
                description="Simpan data kontak yang nanti dipakai untuk restock, stok masuk, dan purchase order."
                action={<AdminStatusBadge variant="soft">{mode === 'edit' ? 'Mode edit' : 'Supplier baru'}</AdminStatusBadge>}
              />
            </div>

            <div className="admin-form-grid">
              <AdminNote title={mode === 'edit' ? 'Supplier terpilih' : 'Keterangan supplier'}>
                {mode === 'edit'
                  ? 'Perbarui identitas supplier seperlunya. Detail kontak dan status operasional dipakai lintas modul restock dan inventori.'
                  : 'Isi data inti supplier dulu. Informasi tambahan cukup yang benar-benar dibutuhkan operasional harian.'}
              </AdminNote>

              <div className="grid gap-3 sm:grid-cols-2">
                <AdminReadonlyField
                  label="Mode panel"
                  value={mode === 'edit' ? 'Edit supplier' : 'Tambah supplier'}
                  helper={mode === 'edit' ? 'Perubahan akan memperbarui supplier yang dipilih' : 'Supplier baru akan bisa dipakai di inventori dan PO'}
                />
                <AdminReadonlyField
                  label="Status draft"
                  value={form.is_active ? 'Aktif' : 'Nonaktif'}
                  helper={selectedSupplier?.code || 'Belum ada kode supplier'}
                />
              </div>

              {selectedSupplier && (
                <AdminNote>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="admin-row-title">{selectedSupplier.name}</p>
                      <p className="admin-row-subtitle mt-1">{selectedSupplier.code || 'Tanpa kode'} | {[selectedSupplier.city, selectedSupplier.province].filter(Boolean).join(', ') || 'Area belum diisi'}</p>
                    </div>
                    <span className={selectedSupplier.is_active ? 'admin-status-pill admin-status-active' : 'admin-status-pill admin-status-inactive'}>
                      {selectedSupplier.is_active ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </div>
                  <div className="mt-4 grid gap-3">
                    <CatalogLinkPreview
                      label="Brand"
                      items={selectedSupplier.linked_brand_names}
                      total={selectedSupplier.linked_brands_count}
                      previewCount={4}
                      expanded={Boolean(expandedCatalog[`${selectedSupplier.id}:brands`])}
                      onToggle={() => toggleCatalogSection(selectedSupplier.id, 'brands')}
                    />
                    <CatalogLinkPreview
                      label="Produk"
                      items={selectedSupplier.linked_product_names}
                      total={selectedSupplier.linked_products_count}
                      previewCount={4}
                      expanded={Boolean(expandedCatalog[`${selectedSupplier.id}:products`])}
                      onToggle={() => toggleCatalogSection(selectedSupplier.id, 'products')}
                    />
                    <CatalogLinkPreview
                      label="Variant"
                      items={selectedSupplier.linked_variant_labels}
                      total={selectedSupplier.linked_variants_count}
                      previewCount={3}
                      expanded={Boolean(expandedCatalog[`${selectedSupplier.id}:variants`])}
                      onToggle={() => toggleCatalogSection(selectedSupplier.id, 'variants')}
                    />
                  </div>
                </AdminNote>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <AdminFormField label="Nama supplier">
                  <Input value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} required />
                </AdminFormField>
                <AdminFormField label="Kode">
                  <Input value={form.code} onChange={(event) => setForm((current) => ({ ...current, code: event.target.value }))} placeholder="Opsional" />
                </AdminFormField>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <AdminFormField label="PIC / contact person">
                  <Input value={form.contact_person} onChange={(event) => setForm((current) => ({ ...current, contact_person: event.target.value }))} />
                </AdminFormField>
                <AdminFormField label="Telepon">
                  <Input value={form.phone} onChange={(event) => setForm((current) => ({ ...current, phone: event.target.value }))} />
                </AdminFormField>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <AdminFormField label="Email">
                  <Input type="email" value={form.email} onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))} />
                </AdminFormField>
                <AdminFormField label="Kota / kabupaten">
                  <Input value={form.city} onChange={(event) => setForm((current) => ({ ...current, city: event.target.value }))} />
                </AdminFormField>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <AdminFormField label="Provinsi">
                  <Input value={form.province} onChange={(event) => setForm((current) => ({ ...current, province: event.target.value }))} />
                </AdminFormField>
                <AdminFormField label="Status supplier">
                  <div className="grid grid-cols-2 gap-2">
                    <AdminChoiceButton
                      onClick={() => setForm((current) => ({ ...current, is_active: true }))}
                      active={form.is_active}
                    >
                      Aktif
                    </AdminChoiceButton>
                    <AdminChoiceButton
                      onClick={() => setForm((current) => ({ ...current, is_active: false }))}
                      active={!form.is_active}
                    >
                      Nonaktif
                    </AdminChoiceButton>
                  </div>
                </AdminFormField>
              </div>

              <AdminFormField label="Alamat">
                <textarea
                  value={form.address}
                  onChange={(event) => setForm((current) => ({ ...current, address: event.target.value }))}
                  rows={3}
                  className="w-full rounded-lg border border-surface-200 px-3 py-2.5 text-sm text-ink-900 outline-none transition focus:border-brand-300 focus:ring-2 focus:ring-brand-100"
                />
              </AdminFormField>

              <AdminFormField label="Catatan">
                <textarea
                  value={form.notes}
                  onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))}
                  rows={3}
                  className="w-full rounded-lg border border-surface-200 px-3 py-2.5 text-sm text-ink-900 outline-none transition focus:border-brand-300 focus:ring-2 focus:ring-brand-100"
                />
              </AdminFormField>
            </div>

            <AdminFormActions
              title={mode === 'edit' ? 'Simpan perubahan supplier' : 'Tambah supplier baru'}
              note="Kontak, area, dan status supplier di sini akan dipakai di modul PO dan inventori."
              primaryAction={(
                <Button type="submit" size="sm" className={ADMIN_BUTTON_CLASS} disabled={saveMutation.isPending}>
                  {saveMutation.isPending ? 'Menyimpan...' : mode === 'edit' ? 'Simpan supplier' : 'Tambah supplier'}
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

function resolveErrorMessage(error, fallback) {
  if (error?.response?.data?.message) return error.response.data.message

  const validationErrors = error?.response?.data?.errors
  if (validationErrors && typeof validationErrors === 'object') {
    const firstError = Object.values(validationErrors).flat()[0]
    if (firstError) return firstError
  }

  return fallback
}
