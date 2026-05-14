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
  AdminEmptyState,
  AdminFormField,
  AdminPageHeader,
  AdminPagination,
  AdminPanel,
  AdminSearchField,
  AdminSectionHeader,
  AdminStatCard,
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
                className={`${ADMIN_BUTTON_CLASS} w-full justify-center xl:w-auto xl:justify-self-end`}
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
              <div className="admin-table-head md:grid-cols-[0.9fr_1fr_0.95fr_0.9fr_1fr_1fr_0.85fr_0.85fr_1fr]">
                <span className="admin-table-label">Aksi</span>
                <span className="admin-table-label">Supplier</span>
                <span className="admin-table-label">Kontak</span>
                <span className="admin-table-label">Brand</span>
                <span className="admin-table-label">Produk</span>
                <span className="admin-table-label">Variant</span>
                <span className="admin-table-label">Dibuat</span>
                <span className="admin-table-label">Diperbarui</span>
                <span className="admin-table-label">Ringkasan</span>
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
                        'admin-table-row md:grid-cols-[0.9fr_1fr_0.95fr_0.9fr_1fr_1fr_0.85fr_0.85fr_1fr] md:items-start',
                        editingId === supplier.id && 'bg-brand-50/50 ring-1 ring-inset ring-brand-200'
                      )}
                    >
                      <div className="admin-table-actions">
                        <p className="admin-mobile-label">Aksi</p>
                        <Button variant="secondary" size="sm" className={ADMIN_BUTTON_CLASS} iconLeft={<Pencil size={13} />} onClick={() => startEdit(supplier)}>
                          Edit
                        </Button>
                        <Button variant="outline" size="sm" className={ADMIN_BUTTON_CLASS} iconLeft={<Trash2 size={13} />} onClick={() => handleDelete(supplier)}>
                          Hapus
                        </Button>
                      </div>

                      <div className="admin-table-cell">
                        <p className="admin-mobile-label">Supplier</p>
                        <p className="admin-row-title">{supplier.name}</p>
                        <p className="admin-row-subtitle mt-1">{supplier.code || '-'}</p>
                        <div className="mt-2">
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
                          <p><strong>Email:</strong> {supplier.email || '-'}</p>
                          <p><strong>Telepon:</strong> {supplier.phone || '-'}</p>
                          <p><strong>Area:</strong> {[supplier.city, supplier.province].filter(Boolean).join(', ') || '-'}</p>
                        </div>
                      </div>

                      <div className="admin-table-cell">
                        <p className="admin-mobile-label">Brand</p>
                        <CatalogLinkPreview
                          label="Brand"
                          items={supplier.linked_brand_names}
                          total={supplier.linked_brands_count}
                          previewCount={4}
                          expanded={Boolean(expandedCatalog[`${supplier.id}:brands`])}
                          onToggle={() => toggleCatalogSection(supplier.id, 'brands')}
                        />
                      </div>

                      <div className="admin-table-cell">
                        <p className="admin-mobile-label">Produk</p>
                        <CatalogLinkPreview
                          label="Produk"
                          items={supplier.linked_product_names}
                          total={supplier.linked_products_count}
                          previewCount={3}
                          expanded={Boolean(expandedCatalog[`${supplier.id}:products`])}
                          onToggle={() => toggleCatalogSection(supplier.id, 'products')}
                        />
                      </div>

                      <div className="admin-table-cell">
                        <p className="admin-mobile-label">Variant</p>
                        <CatalogLinkPreview
                          label="Variant"
                          items={supplier.linked_variant_labels}
                          total={supplier.linked_variants_count}
                          previewCount={2}
                          expanded={Boolean(expandedCatalog[`${supplier.id}:variants`])}
                          onToggle={() => toggleCatalogSection(supplier.id, 'variants')}
                        />
                      </div>

                      <div className="admin-table-cell">
                        <p className="admin-mobile-label">Dibuat</p>
                        <AdminAuditMeta date={supplier.created_at} actorName={supplier.created_by_name} fallbackActor="Admin belum tercatat" />
                      </div>

                      <div className="admin-table-cell">
                        <p className="admin-mobile-label">Diperbarui</p>
                        <AdminAuditMeta date={supplier.updated_at} actorName={supplier.updated_by_name} fallbackActor="Belum ada update admin" />
                      </div>

                      <div className="admin-table-cell">
                        <p className="admin-mobile-label">Ringkasan</p>
                        <div className="admin-table-summary">
                          <p><strong>Movement:</strong> {supplier.inventory_movements_count}</p>
                          <p><strong>Produk:</strong> {supplier.linked_products_count}</p>
                          <p><strong>Variant:</strong> {supplier.linked_variants_count}</p>
                          <p><strong>Brand:</strong> {supplier.linked_brands_count}</p>
                          <p><strong>Produk direct:</strong> {supplier.direct_products_count}</p>
                          <p><strong>Variant direct:</strong> {supplier.direct_variants_count}</p>
                          <p><strong>Varian ikut supplier produk:</strong> {supplier.inherited_variants_count}</p>
                          <p><strong>Alamat:</strong> {supplier.address || '-'}</p>
                          <p><strong>Catatan:</strong> {supplier.notes || '-'}</p>
                        </div>
                      </div>
                    </div>
                  ))
                ) : (
                  <AdminEmptyState title="Belum ada supplier" description="Mulai dari supplier utama agar restock dan stock in punya referensi yang jelas." />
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
                description="Simpan data kontak yang nanti dipakai untuk restock, stock in, dan purchase order."
                action={mode === 'edit' ? (
                  <Button type="button" variant="ghost" size="sm" className={ADMIN_BUTTON_CLASS} onClick={resetForm}>
                    Batal
                  </Button>
                ) : null}
              />
            </div>

            <div className="admin-form-grid">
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
                    <button
                      type="button"
                      onClick={() => setForm((current) => ({ ...current, is_active: true }))}
                      className={cn('rounded-md border px-3 py-2 text-sm font-medium transition', form.is_active ? 'border-brand-200 bg-brand-50 text-brand-600' : 'border-surface-200 bg-white text-ink-600 hover:border-brand-200')}
                    >
                      Aktif
                    </button>
                    <button
                      type="button"
                      onClick={() => setForm((current) => ({ ...current, is_active: false }))}
                      className={cn('rounded-md border px-3 py-2 text-sm font-medium transition', !form.is_active ? 'border-surface-200 bg-surface-50 text-ink-900' : 'border-surface-200 bg-white text-ink-600 hover:border-brand-200')}
                    >
                      Nonaktif
                    </button>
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

            <div className="border-t border-surface-200 px-4 py-4">
              <div className="flex flex-wrap gap-2">
                <Button type="submit" size="sm" className={ADMIN_BUTTON_CLASS} disabled={saveMutation.isPending}>
                  {saveMutation.isPending ? 'Menyimpan...' : mode === 'edit' ? 'Simpan supplier' : 'Tambah supplier'}
                </Button>
                <Button type="button" variant="secondary" size="sm" className={ADMIN_BUTTON_CLASS} onClick={resetForm} disabled={saveMutation.isPending}>
                  Kosongkan
                </Button>
              </div>
            </div>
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
