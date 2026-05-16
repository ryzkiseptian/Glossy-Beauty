import { useEffect, useMemo, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ChevronDown, ChevronUp, Pencil, Plus, RefreshCcw, Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'
import {
  createAdminProductVariant,
  createAdminProduct,
  deleteAdminProductVariant,
  deleteAdminProduct,
  getAdminProductVariants,
  getAdminProductOptions,
  getAdminProducts,
  updateAdminProductVariant,
  updateAdminProduct,
} from '../../services/admin'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'
import { InlineLoader } from '../../components/ui/PageState'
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
  AdminStatusBadge,
  AdminTableActionButton,
} from '../../components/admin/AdminPrimitives'
import { cn } from '../../utils/cn'

const formatRp = (value) => `Rp ${Number(value || 0).toLocaleString('id-ID')}`
const formatSignedRp = (value) => `${value >= 0 ? '+' : '-'} ${formatRp(Math.abs(value))}`
const formatPackageMetrics = ({ weight_grams, length_cm, width_cm, height_cm }) => {
  const weight = Number(weight_grams || 0)
  const length = Number(length_cm || 0)
  const width = Number(width_cm || 0)
  const height = Number(height_cm || 0)

  if (!weight && !length && !width && !height) {
    return 'Belum diatur'
  }

  return `${weight || 0} g | ${length || 0} x ${width || 0} x ${height || 0} cm`
}
const AUTO_INPUT_CLASS = 'bg-surface-50 font-medium text-ink-900'
const DEFAULT_VARIANT_FORM = {
  shade_name: '',
  shade_code: '',
  sku: '',
  stock: '0',
  price: '',
  primary_supplier_id: '',
  weight_grams: '',
  length_cm: '',
  width_cm: '',
  height_cm: '',
  is_active: true,
}

const DEFAULT_FORM = {
  name: '',
  slug: '',
  description: '',
  price: '',
  stock: '0',
  weight_grams: '',
  length_cm: '',
  width_cm: '',
  height_cm: '',
  image: '',
  category_id: '',
  brand_id: '',
  primary_supplier_id: '',
  is_active: true,
}

const slugify = (value = '') =>
  value
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '')

function findOptionById(items, id) {
  return items.find((item) => String(item.id) === String(id)) || null
}

function calculateSuggestedPrice(categoryId, brandId, categories, brands, pricing) {
  const category = findOptionById(categories, categoryId)
  const brand = findOptionById(brands, brandId)
  const fallbackBase = Number(pricing?.fallback_base || 99000)
  const base = Number(pricing?.category_base?.[category?.slug] ?? fallbackBase)
  const adjustment = Number(pricing?.brand_adjustment?.[brand?.slug] ?? 0)
  const total = Math.max(45000, Math.round((base + adjustment) / 1000) * 1000)

  return {
    total,
    base,
    adjustment,
    category,
    brand,
  }
}

function getProductStatusMeta(isActive) {
  return isActive
    ? {
        label: 'Aktif',
        className: 'admin-status-pill admin-status-active',
        variant: 'neutral',
      }
    : {
        label: 'Nonaktif',
        className: 'admin-status-pill admin-status-inactive',
        variant: 'soft',
      }
}

function getOperationalStatusMeta(status) {
  switch (status) {
    case 'ready':
      return {
        label: 'Siap operasional',
        className: 'admin-status-pill admin-status-active',
      }
    case 'needs_purchase_history':
      return {
        label: 'Belum ada PO masuk',
        className: 'admin-status-pill border-warning-100 bg-warning-50 text-warning-700',
      }
    case 'inactive':
      return {
        label: 'Nonaktif',
        className: 'admin-status-pill admin-status-inactive',
      }
    default:
      return {
        label: 'Perlu supplier',
        className: 'admin-status-pill border-danger-100 bg-danger-50 text-danger-600',
      }
  }
}

function compareProducts(a, b) {
  return [
    a.category_name || '',
    a.brand_name || '',
    a.name || '',
  ]
    .join('||')
    .localeCompare(
      [
        b.category_name || '',
        b.brand_name || '',
        b.name || '',
      ].join('||'),
      'id',
      { sensitivity: 'base' }
    )
}

export default function AdminProductsPage() {
  const queryClient = useQueryClient()
  const rowRefs = useRef(new Map())
  const [filters, setFilters] = useState({ search: '', status: 'all', page: 1 })
  const [mode, setMode] = useState('create')
  const [editingId, setEditingId] = useState(null)
  const [form, setForm] = useState(DEFAULT_FORM)
  const [syncSuggestedPrice, setSyncSuggestedPrice] = useState(true)
  const [isShadeSectionOpen, setIsShadeSectionOpen] = useState(true)
  const [variantMode, setVariantMode] = useState('create')
  const [editingVariantId, setEditingVariantId] = useState(null)
  const [variantForm, setVariantForm] = useState(DEFAULT_VARIANT_FORM)
  const [variantStockDrafts, setVariantStockDrafts] = useState({})

  const {
    data,
    isLoading,
    isFetching,
    isError,
    error,
  } = useQuery({
    queryKey: ['admin-products', filters],
    queryFn: () =>
      getAdminProducts({
        per_page: 10,
        page: filters.page,
        search: filters.search || undefined,
        status: filters.status !== 'all' ? filters.status : undefined,
      }),
  })

  const {
    data: options,
    isLoading: isOptionsLoading,
    isError: isOptionsError,
  } = useQuery({
    queryKey: ['admin-product-options'],
    queryFn: getAdminProductOptions,
  })

  const products = useMemo(() => data?.data || [], [data?.data])
  const sortedProducts = useMemo(() => [...products].sort(compareProducts), [products])
  const total = data?.total || 0
  const currentPage = data?.current_page || 1
  const lastPage = data?.last_page || 1
  const categories = useMemo(() => options?.categories || [], [options?.categories])
  const brands = useMemo(() => options?.brands || [], [options?.brands])
  const suppliers = useMemo(() => options?.suppliers || [], [options?.suppliers])
  const pricing = useMemo(
    () => options?.pricing || { fallback_base: 99000, category_base: {}, brand_adjustment: {} },
    [options?.pricing]
  )
  const catalogAudit = useMemo(
    () => options?.catalog_audit || {
      total_products: 0,
      active_products: 0,
      total_variants: 0,
      total_suppliers: 0,
      products_missing_supplier: 0,
      variants_missing_supplier: 0,
      products_with_purchase_history: 0,
      products_with_cost_basis: 0,
      products_ready_for_operations: 0,
      products_needing_review: 0,
    },
    [options?.catalog_audit]
  )
  const effectiveCategoryId = form.category_id || String(categories[0]?.id || '')
  const effectiveBrandId = form.brand_id || String(brands[0]?.id || '')
  const selectedProduct = sortedProducts.find((product) => product.id === editingId) || null
  const selectedCategory = useMemo(() => findOptionById(categories, effectiveCategoryId), [categories, effectiveCategoryId])
  const selectedBrand = useMemo(() => findOptionById(brands, effectiveBrandId), [brands, effectiveBrandId])
  const slugPreview = useMemo(() => slugify(form.name), [form.name])
  const currentStatusMeta = useMemo(() => getProductStatusMeta(form.is_active), [form.is_active])
  const suggestedPricing = useMemo(
    () => calculateSuggestedPrice(effectiveCategoryId, effectiveBrandId, categories, brands, pricing),
    [brands, categories, effectiveBrandId, effectiveCategoryId, pricing]
  )
  const {
    data: variantData,
    isLoading: isVariantsLoading,
    isFetching: isVariantsFetching,
  } = useQuery({
    queryKey: ['admin-product-variants', editingId],
    queryFn: () => getAdminProductVariants(editingId),
    enabled: Boolean(editingId),
  })

  const variantRows = useMemo(() => variantData?.data || [], [variantData?.data])
  const editingUsesVariants = Boolean(selectedProduct?.has_variants || variantRows.length > 0)
  const effectivePrice = syncSuggestedPrice && effectiveCategoryId && effectiveBrandId
    ? String(suggestedPricing.total || '')
    : form.price
  const totalSellableStock = editingUsesVariants
    ? Number(variantData?.total_stock ?? selectedProduct?.total_stock ?? 0)
    : Number(selectedProduct?.total_stock ?? form.stock ?? 0)
  const activeCount = sortedProducts.filter((product) => product.is_active).length
  const lowStockCount = sortedProducts.filter((product) => {
    const stock = Number(product.total_stock ?? product.stock ?? 0)
    return stock > 0 && stock <= 10
  }).length
  const currentOperationalStatus = useMemo(
    () => getOperationalStatusMeta(selectedProduct?.operational_status || 'needs_supplier'),
    [selectedProduct?.operational_status]
  )
  const editingVariant = useMemo(
    () => variantRows.find((variant) => variant.id === editingVariantId) || null,
    [editingVariantId, variantRows]
  )

  useEffect(() => {
    if (!editingId) return

    const row = rowRefs.current.get(editingId)
    if (!row) return

    row.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [editingId])

  const saveMutation = useMutation({
    mutationFn: (payload) => (editingId ? updateAdminProduct(editingId, payload) : createAdminProduct(payload)),
    onSuccess: (result) => {
      toast.success(editingId ? 'Produk berhasil diperbarui' : 'Produk berhasil ditambahkan')
      queryClient.invalidateQueries({ queryKey: ['admin-products'] })
      startEdit(result)
    },
    onError: (mutationError) => {
      toast.error(resolveErrorMessage(mutationError, editingId ? 'Gagal memperbarui produk' : 'Gagal menambahkan produk'))
    },
  })

  const deleteMutation = useMutation({
    mutationFn: deleteAdminProduct,
    onSuccess: (_, deletedId) => {
      toast.success('Produk berhasil dihapus')
      queryClient.invalidateQueries({ queryKey: ['admin-products'] })
      if (editingId === deletedId) {
        resetForm()
      }
    },
    onError: (mutationError) => {
      toast.error(resolveErrorMessage(mutationError, 'Gagal menghapus produk'))
    },
  })

  const saveVariantMutation = useMutation({
    mutationFn: (payload) => (
      editingVariantId
        ? updateAdminProductVariant(editingVariantId, payload)
        : createAdminProductVariant(editingId, payload)
    ),
    onSuccess: () => {
      toast.success(editingVariantId ? 'Shade berhasil diperbarui' : 'Shade berhasil ditambahkan')
      queryClient.invalidateQueries({ queryKey: ['admin-products'] })
      queryClient.invalidateQueries({ queryKey: ['admin-product-variants', editingId] })
      resetVariantForm()
    },
    onError: (mutationError) => {
      toast.error(resolveErrorMessage(mutationError, editingVariantId ? 'Gagal memperbarui shade' : 'Gagal menambahkan shade'))
    },
  })

  const updateVariantStockMutation = useMutation({
    mutationFn: ({ variant, stock }) =>
      updateAdminProductVariant(variant.id, {
        shade_name: variant.shade_name,
        shade_code: variant.shade_code || '',
        stock,
        price: variant.price ?? '',
        sku: variant.sku || '',
        primary_supplier_id: variant.primary_supplier_id || '',
        weight_grams: variant.weight_grams ?? '',
        length_cm: variant.length_cm ?? '',
        width_cm: variant.width_cm ?? '',
        height_cm: variant.height_cm ?? '',
        is_active: variant.is_active,
      }),
    onSuccess: () => {
      toast.success('Stok shade diperbarui')
      queryClient.invalidateQueries({ queryKey: ['admin-products'] })
      queryClient.invalidateQueries({ queryKey: ['admin-product-variants', editingId] })
    },
    onError: (mutationError) => {
      toast.error(resolveErrorMessage(mutationError, 'Belum bisa memperbarui stok shade'))
    },
  })

  const deleteVariantMutation = useMutation({
    mutationFn: deleteAdminProductVariant,
    onSuccess: () => {
      toast.success('Shade berhasil dihapus')
      queryClient.invalidateQueries({ queryKey: ['admin-products'] })
      queryClient.invalidateQueries({ queryKey: ['admin-product-variants', editingId] })
      resetVariantForm()
    },
    onError: (mutationError) => {
      toast.error(resolveErrorMessage(mutationError, 'Gagal menghapus shade'))
    },
  })

  function resetForm(nextCategoryId = '', nextBrandId = '') {
    setMode('create')
    setEditingId(null)
    setSyncSuggestedPrice(true)
    setIsShadeSectionOpen(true)
    setVariantStockDrafts({})
    resetVariantForm()
    setForm({
      ...DEFAULT_FORM,
      category_id: nextCategoryId || String(categories[0]?.id || ''),
      brand_id: nextBrandId || String(brands[0]?.id || ''),
      is_active: true,
    })
  }

  function startEdit(product) {
    setMode('edit')
    setEditingId(product.id)
    setSyncSuggestedPrice(false)
    setIsShadeSectionOpen(true)
    setVariantStockDrafts({})
    resetVariantForm()
    setForm({
      name: product.name || '',
      slug: '',
      description: product.description || '',
      price: String(product.price ?? ''),
      stock: String(product.legacy_stock ?? product.stock ?? 0),
      weight_grams: product.weight_grams ? String(product.weight_grams) : '',
      length_cm: product.length_cm ? String(product.length_cm) : '',
      width_cm: product.width_cm ? String(product.width_cm) : '',
      height_cm: product.height_cm ? String(product.height_cm) : '',
      image: product.image || product.image_url || '',
      category_id: String(product.category_id || ''),
      brand_id: String(product.brand_id || ''),
      primary_supplier_id: String(product.primary_supplier_id || ''),
      is_active: Boolean(product.is_active),
    })
  }

  function handleSubmit(event) {
    event.preventDefault()
    const payload = {
      ...form,
      category_id: effectiveCategoryId,
      brand_id: effectiveBrandId,
      price: effectivePrice,
    }

    saveMutation.mutate(
      editingUsesVariants
        ? { ...payload, stock: undefined }
        : payload
    )
  }

  function resetVariantForm() {
    setVariantMode('create')
    setEditingVariantId(null)
    setVariantForm({
      ...DEFAULT_VARIANT_FORM,
      primary_supplier_id: String(selectedProduct?.primary_supplier_id || ''),
    })
  }

  function startVariantEdit(variant) {
    setVariantMode('edit')
    setEditingVariantId(variant.id)
    setIsShadeSectionOpen(true)
    setVariantForm({
      shade_name: variant.shade_name || '',
      shade_code: variant.shade_code || '',
      sku: variant.sku || '',
      stock: String(variant.stock ?? 0),
      price: variant.price === null || variant.price === undefined ? '' : String(variant.price),
      primary_supplier_id: String(variant.primary_supplier_id || selectedProduct?.primary_supplier_id || ''),
      weight_grams: variant.weight_grams ? String(variant.weight_grams) : '',
      length_cm: variant.length_cm ? String(variant.length_cm) : '',
      width_cm: variant.width_cm ? String(variant.width_cm) : '',
      height_cm: variant.height_cm ? String(variant.height_cm) : '',
      is_active: Boolean(variant.is_active),
    })
  }

  function handleVariantSubmit(event) {
    event.preventDefault()
    if (!editingId) return
    saveVariantMutation.mutate(variantForm)
  }

  function handleDelete(product) {
    const confirmed = window.confirm(`Hapus produk "${product.name}"? Tindakan ini tidak bisa dibatalkan.`)
    if (!confirmed) return
    deleteMutation.mutate(product.id)
  }

  function handleVariantDelete(variant) {
    const confirmed = window.confirm(`Hapus shade "${variant.shade_name}"?`)
    if (!confirmed) return
    deleteVariantMutation.mutate(variant.id)
  }

  function handleVariantStockSave(variant) {
    const nextStock = Number(variantStockDrafts[variant.id] ?? variant.stock ?? 0)
    updateVariantStockMutation.mutate({ variant, stock: nextStock })
  }

  function handleCategoryChange(event) {
    const value = event.target.value
    setSyncSuggestedPrice(true)
    setForm((current) => ({ ...current, category_id: value }))
  }

  function handleBrandChange(event) {
    const value = event.target.value
    setSyncSuggestedPrice(true)
    setForm((current) => ({ ...current, brand_id: value }))
  }

  return (
    <section className="admin-page">
      <AdminPageHeader
        kicker="Kelola katalog"
        title="Produk"
        note="Urutan produk mengikuti kategori, brand, lalu nama supaya admin lebih cepat scan data."
        meta={`${total} produk`}
        action={(
          <Button size="sm" className={ADMIN_BUTTON_CLASS} iconLeft={<Plus size={15} />} onClick={() => resetForm()}>
            Tambah produk
          </Button>
        )}
      />

      <div className="grid gap-3 sm:grid-cols-5">
        <AdminStatCard label="Total produk" value={isLoading ? '...' : total} />
        <AdminStatCard label="Produk aktif" value={isLoading ? '...' : activeCount} />
        <AdminStatCard label="Perlu supplier" value={isOptionsLoading ? '...' : catalogAudit.products_missing_supplier} />
        <AdminStatCard label="Sudah ada PO masuk" value={isOptionsLoading ? '...' : catalogAudit.products_with_purchase_history} />
        <AdminStatCard label="Stok menipis" value={isLoading ? '...' : lowStockCount} />
      </div>

      {catalogAudit.total_suppliers === 0 && (
        <AdminPanel className="border-danger-100 bg-danger-50">
          <div className="px-4 py-4 text-sm text-danger-700">
            Belum ada supplier di database. Isi supplier dulu lalu kaitkan ke produk atau shade sebelum dipakai untuk purchase order, stok, dan profit yang akurat.
          </div>
        </AdminPanel>
      )}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.4fr)_24rem]">
        <AdminPanel>
          <div className="border-b border-surface-200 px-4 py-4">
            <div className="admin-toolbar-grid">
              <AdminSearchField
                value={filters.search}
                onChange={(event) => setFilters((current) => ({ ...current, page: 1, search: event.target.value }))}
                placeholder="Cari produk / brand"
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
                onClick={() => queryClient.invalidateQueries({ queryKey: ['admin-products'] })}
              >
                Muat ulang
              </Button>
            </div>
          </div>

          {isFetching && !isLoading && (
            <div className="border-b border-surface-200 px-4 py-3">
              <InlineLoader label="Memperbarui daftar produk..." />
            </div>
          )}

          {isError && (
            <div className="border-b border-danger-100 bg-danger-50 px-4 py-3 text-sm text-danger-600">
              {resolveErrorMessage(error, 'Data produk belum bisa dimuat.')}
            </div>
          )}

          <div className="px-4 py-4">
            <div className="admin-table-shell">
              <div className="admin-table-head xl:grid-cols-[0.62fr_1.35fr_0.92fr_0.95fr_0.88fr]">
                <span className="admin-table-label">Aksi</span>
                <span className="admin-table-label">Produk</span>
                <span className="admin-table-label">Status</span>
                <span className="admin-table-label">Harga & stok</span>
                <span className="admin-table-label">Aktivitas</span>
              </div>

              <div className="admin-table-body">
                {(isLoading ? Array.from({ length: 5 }, (_, index) => ({ id: index, loading: true })) : sortedProducts).map((product, index) => (
                  <div
                    key={product.id ?? index}
                    ref={(node) => {
                      if (!product.loading && product.id) {
                        if (node) {
                          rowRefs.current.set(product.id, node)
                        } else {
                          rowRefs.current.delete(product.id)
                        }
                      }
                    }}
                    className={cn(
                      'admin-table-row xl:grid-cols-[0.62fr_1.35fr_0.92fr_0.95fr_0.88fr] xl:items-start',
                      editingId === product.id && 'bg-brand-50/50 ring-1 ring-inset ring-brand-200'
                    )}
                  >
                    <div className="admin-table-actions">
                      <p className="admin-mobile-label">Aksi</p>
                      <AdminTableActionButton
                        tone="muted"
                        iconLeft={<Pencil size={13} />}
                        disabled={product.loading || saveMutation.isPending}
                        onClick={() => startEdit(product)}
                      >
                        Edit
                      </AdminTableActionButton>
                      <AdminTableActionButton
                        tone="danger"
                        iconLeft={<Trash2 size={13} />}
                        disabled={product.loading || deleteMutation.isPending}
                        onClick={() => handleDelete(product)}
                      >
                        Hapus
                      </AdminTableActionButton>
                    </div>

                    <div className="admin-table-cell">
                      <p className="admin-mobile-label">Produk</p>
                      <p className="admin-row-title line-clamp-2">{product.loading ? 'Memuat...' : product.name}</p>
                      <p className="admin-row-subtitle mt-1 break-all">{product.loading ? '...' : product.slug || '-'}</p>
                      {!product.loading && product.description && (
                        <p className="admin-row-subtitle mt-2 line-clamp-2">{product.description}</p>
                      )}
                    </div>

                    <div className="admin-table-cell">
                      <p className="admin-mobile-label">Status</p>
                      {product.loading ? (
                        <p className="admin-table-meta">...</p>
                      ) : (
                        <div className="admin-status-cluster">
                          <span className={getProductStatusMeta(product.is_active).className}>
                            {getProductStatusMeta(product.is_active).label}
                          </span>
                          <span className={getOperationalStatusMeta(product.operational_status).className}>
                            {getOperationalStatusMeta(product.operational_status).label}
                          </span>
                          {product.has_variants && Number(product.variants_count) > 1 && (
                            <span className="admin-status-pill admin-status-inactive">
                              {product.variants_count} shade
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="admin-table-cell">
                      <p className="admin-mobile-label">Harga & stok</p>
                      {product.loading ? (
                        <p className="admin-table-meta">...</p>
                      ) : (
                        <div className="admin-table-summary">
                          <p><strong>Harga:</strong> {formatRp(product.price)}</p>
                          <p><strong>Stok jual:</strong> {Number(product.total_stock ?? product.stock ?? 0)} unit</p>
                          <p><strong>Katalog:</strong> {[product.category_name, product.brand_name].filter(Boolean).join(' | ') || '-'}</p>
                          <p><strong>Supplier:</strong> {product.supplier_name || '-'}</p>
                        </div>
                      )}
                    </div>

                    <div className="admin-table-cell">
                      <p className="admin-mobile-label">Aktivitas</p>
                      {product.loading ? (
                        <p className="admin-table-meta">...</p>
                      ) : (
                        <AdminAuditMeta
                          date={product.updated_at}
                          actorName={product.updated_by_name}
                          fallbackActor="Belum ada update admin"
                        />
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {!isLoading && products.length === 0 && (
            <AdminEmptyState
              title="Tidak ada produk yang cocok."
              description="Coba ubah filter atau tambah produk baru."
            />
          )}

          <div className="border-t border-surface-200 px-4 py-3">
            <p className="text-sm text-ink-500">
              Menampilkan {products.length} dari {total} produk
            </p>
            <AdminPagination
              currentPage={currentPage}
              lastPage={lastPage}
              isBusy={isFetching}
              onPrev={() => setFilters((current) => ({ ...current, page: current.page - 1 }))}
              onNext={() => setFilters((current) => ({ ...current, page: current.page + 1 }))}
            />
          </div>
        </AdminPanel>

        <AdminPanel className="admin-editor-panel">
          <div className="admin-panel-section">
            <AdminSectionHeader
              title={mode === 'edit' ? 'Edit produk' : 'Tambah produk'}
              description="Atur nama, kategori, brand, harga, stok dasar, status katalog, dan shade tiap produk."
              action={<AdminStatusBadge variant="soft">{mode === 'edit' ? 'Mode edit' : 'Produk baru'}</AdminStatusBadge>}
            />
            {selectedProduct && (
              <AdminNote tone={selectedProduct.has_variants && !selectedProduct.has_active_variants ? 'warning' : 'neutral'} className="mt-3">
                <p>
                  Sedang mengedit <span className="font-medium text-ink-900">{selectedProduct.name}</span>.
                </p>
                <p>
                  Stok jual aktif <span className="font-medium text-ink-900">{totalSellableStock}</span>
                  {editingUsesVariants ? ' dari shade aktif.' : ' dari stok produk.'}
                </p>
                {selectedProduct.has_variants && !selectedProduct.has_active_variants && (
                  <p>Produk ini punya shade, tapi semuanya sedang nonaktif. Stok jual aktif sekarang 0.</p>
                )}
              </AdminNote>
            )}
          </div>

          {isOptionsError ? (
            <div className="px-4 py-4 text-sm text-danger-600">Opsi kategori dan brand belum bisa dimuat.</div>
          ) : (
            <form onSubmit={handleSubmit}>
              <div className="admin-form-grid">
                <AdminFormField label="Nama produk">
                  <Input
                    value={form.name}
                    onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
                    placeholder="Contoh: Cushion Soft Matte"
                    required
                  />
                </AdminFormField>

                <AdminReadonlyField
                  label="Slug otomatis"
                  value={slugPreview || '-'}
                  helper="Slug hanya keterangan hasil nama saat ini, bukan tombol atau input aksi."
                />

                <AdminFormField label="Deskripsi">
                  <Input
                    as="textarea"
                    rows={4}
                    value={form.description}
                    onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))}
                    className="min-h-[110px] resize-y"
                    placeholder="Tulis deskripsi singkat produk..."
                  />
                </AdminFormField>

                <AdminFormField
                  label="Gambar produk"
                  helper="Isi path atau URL gambar utama produk. Ini dipakai sebagai source gambar katalog."
                >
                  <Input
                    value={form.image}
                    onChange={(event) => setForm((current) => ({ ...current, image: event.target.value }))}
                    placeholder="Contoh: products/wardah-colorfit-cushion.jpg"
                  />
                </AdminFormField>

                <div className="grid gap-4 sm:grid-cols-2">
                  <AdminFormField label="Kategori">
                    <select
                      value={effectiveCategoryId}
                      onChange={handleCategoryChange}
                      className={ADMIN_SELECT_CLASS}
                      disabled={isOptionsLoading}
                      required
                    >
                      <option value="">Pilih kategori</option>
                      {categories.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                  </AdminFormField>

                  <AdminFormField label="Brand">
                    <select
                      value={effectiveBrandId}
                      onChange={handleBrandChange}
                      className={ADMIN_SELECT_CLASS}
                      disabled={isOptionsLoading}
                      required
                    >
                      <option value="">Pilih brand</option>
                      {brands.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                  </AdminFormField>
                </div>

                <AdminFormField label="Supplier utama">
                  <select
                    value={form.primary_supplier_id}
                    onChange={(event) => setForm((current) => ({ ...current, primary_supplier_id: event.target.value }))}
                    className={ADMIN_SELECT_CLASS}
                    disabled={isOptionsLoading}
                  >
                    <option value="">Pilih supplier utama</option>
                    {suppliers.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                </AdminFormField>

                <div className="grid gap-4 sm:grid-cols-2">
                  <AdminFormField
                    label="Harga jual"
                    helper={`Harga saran ${formatRp(suggestedPricing.total)} berdasarkan kategori dan brand. Anda tetap bisa ubah manual.`}
                  >
                    <div className="space-y-2">
                      <Input
                        type="number"
                        min="0"
                        step="0.01"
                        value={effectivePrice}
                        onChange={(event) => {
                          setSyncSuggestedPrice(false)
                          setForm((current) => ({ ...current, price: event.target.value }))
                        }}
                        className={syncSuggestedPrice ? AUTO_INPUT_CLASS : ''}
                      />
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="rounded-md shadow-none hover:translate-y-0"
                          onClick={() => {
                            setSyncSuggestedPrice(true)
                            setForm((current) => ({ ...current, price: '' }))
                          }}
                        >
                          Pakai harga saran
                        </Button>
                        {!syncSuggestedPrice && (
                          <p className="self-center text-xs text-ink-500">
                            Harga sedang diubah manual oleh admin.
                          </p>
                        )}
                      </div>
                    </div>
                  </AdminFormField>

                  <AdminFormField
                    label={editingUsesVariants ? 'Stok dasar produk' : 'Stok jual produk'}
                    helper={
                      editingUsesVariants
                        ? 'Produk ini sudah punya shade. Stok jual pelanggan mengikuti total shade aktif. Field ini hanya sisa stok dasar lama dan tidak ikut disimpan saat edit.'
                        : 'Dipakai sebagai stok jual utama kalau produk belum punya shade aktif.'
                    }
                  >
                    <Input
                      type="number"
                      min="0"
                      value={form.stock}
                      onChange={(event) => setForm((current) => ({ ...current, stock: event.target.value }))}
                      placeholder="0"
                      disabled={editingUsesVariants}
                      required
                    />
                  </AdminFormField>
                </div>

                <AdminNote title="Metrik pengiriman produk" className="p-4">
                  <p>
                    Dipakai sebagai dasar hitung ongkir kalau shade belum punya bobot atau dimensi sendiri.
                  </p>
                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    <AdminFormField label="Berat (gram)">
                      <Input
                        type="number"
                        min="1"
                        value={form.weight_grams}
                        onChange={(event) => setForm((current) => ({ ...current, weight_grams: event.target.value }))}
                        placeholder="Contoh: 350"
                      />
                    </AdminFormField>
                    <AdminFormField label="Panjang (cm)">
                      <Input
                        type="number"
                        min="0.1"
                        step="0.01"
                        value={form.length_cm}
                        onChange={(event) => setForm((current) => ({ ...current, length_cm: event.target.value }))}
                        placeholder="Contoh: 14"
                      />
                    </AdminFormField>
                    <AdminFormField label="Lebar (cm)">
                      <Input
                        type="number"
                        min="0.1"
                        step="0.01"
                        value={form.width_cm}
                        onChange={(event) => setForm((current) => ({ ...current, width_cm: event.target.value }))}
                        placeholder="Contoh: 14"
                      />
                    </AdminFormField>
                    <AdminFormField label="Tinggi (cm)">
                      <Input
                        type="number"
                        min="0.1"
                        step="0.01"
                        value={form.height_cm}
                        onChange={(event) => setForm((current) => ({ ...current, height_cm: event.target.value }))}
                        placeholder="Contoh: 7"
                      />
                    </AdminFormField>
                  </div>
                </AdminNote>

                <AdminFormField label="Status katalog">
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

              <div className="admin-copy-block">
                <p className="admin-copy-title">Ringkasan produk aktif</p>
                <p className="admin-copy-note">Detail inti produk saya ringkas di sini supaya admin tidak perlu baca semua field saat cek kesiapan katalog.</p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <AdminReadonlyField label="Dasar kategori" value={selectedCategory ? formatRp(suggestedPricing.base) : '-'} />
                <AdminReadonlyField label="Penyesuaian brand" value={selectedBrand ? formatSignedRp(suggestedPricing.adjustment) : '-'} />
                <AdminReadonlyField label="Harga saran" value={selectedCategory && selectedBrand ? formatRp(suggestedPricing.total) : '-'} />
                <AdminReadonlyField label="Harga final" value={effectivePrice ? formatRp(effectivePrice) : '-'} />
                <AdminReadonlyField label="Supplier" value={suppliers.find((item) => String(item.id) === String(form.primary_supplier_id))?.name || selectedProduct?.supplier_name || '-'} />
                <AdminReadonlyField label="Gambar" value={form.image ? 'Sudah diisi' : 'Belum ada'} />
                <AdminReadonlyField label="Sumber stok jual" value={editingUsesVariants ? 'Total shade aktif' : 'Stok produk utama'} />
                <AdminReadonlyField label="Total stok jual" value={totalSellableStock} />
                <AdminReadonlyField label="Metrik paket" value={formatPackageMetrics(form)} />
                {editingUsesVariants && <AdminReadonlyField label="Stok dasar produk" value={form.stock || '0'} />}
                {selectedProduct && <AdminReadonlyField label="Histori PO" value={selectedProduct.has_purchase_history ? 'Sudah ada' : 'Belum ada'} />}
                {selectedProduct && <AdminReadonlyField label="Snapshot HPP" value={selectedProduct.has_cost_basis_history ? 'Sudah ada' : 'Belum ada'} />}
                <AdminReadonlyField label="Status katalog" value={currentStatusMeta.label} helper={form.is_active ? 'Produk aktif di katalog' : 'Produk disembunyikan dari katalog'} />
                {selectedProduct && (
                  <AdminReadonlyField
                    label="Kesiapan operasional"
                    value={currentOperationalStatus.label}
                    helper={currentOperationalStatus.label === 'Siap jual' ? 'Data inti produk sudah aman dipakai operasional' : 'Masih ada bagian yang perlu dirapikan'}
                  />
                )}
              </div>

              {selectedProduct?.operational_warnings?.length > 0 && (
                <AdminNote title="Perlu dirapikan dulu" tone="warning">
                  <div className="space-y-1">
                    {selectedProduct.operational_warnings.map((warning) => (
                      <p key={warning}>- {warning}</p>
                    ))}
                  </div>
                </AdminNote>
              )}
            </div>

              <AdminFormActions
                title="Siap disimpan"
                note="Pastikan nama, harga jual, supplier, dan status katalog sudah sesuai. Detail penting sudah diringkas di panel atas."
                primaryAction={(
                  <Button type="submit" size="sm" className={ADMIN_BUTTON_CLASS} disabled={saveMutation.isPending || isOptionsLoading}>
                    {saveMutation.isPending ? 'Menyimpan...' : mode === 'edit' ? 'Simpan perubahan' : 'Tambah produk'}
                  </Button>
                )}
                secondaryAction={(
                  <Button type="button" variant="secondary" size="sm" className={ADMIN_BUTTON_CLASS} onClick={() => resetForm()} disabled={saveMutation.isPending}>
                    Reset form
                  </Button>
                )}
              />
            </form>
          )}

          {editingId && (
            <>
              <div className="admin-panel-section">
                <AdminSectionHeader
                  title="Shade produk"
                  description="Tambah shade baru tanpa bikin produk lain. Total stoknya ikut terhitung otomatis."
                  action={(
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className={ADMIN_BUTTON_CLASS}
                        iconLeft={isShadeSectionOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                        onClick={() => setIsShadeSectionOpen((current) => !current)}
                      >
                        {isShadeSectionOpen ? 'Tutup daftar shade' : 'Buka daftar shade'}
                      </Button>
                      <Button variant="outline" size="sm" className={ADMIN_BUTTON_CLASS} onClick={resetVariantForm}>
                        Tambah shade
                      </Button>
                    </div>
                  )}
                />
              </div>

              {isShadeSectionOpen && (
                <>
                  <AdminNote title="Daftar shade" className="mx-4 mt-4">
                    Gunakan tabel ini untuk cek cepat stok, harga override, dan status shade. Detail edit tetap dikerjakan di form bawah supaya area kerja tidak terasa padat.
                  </AdminNote>

                  <div className="px-4 pb-4 pt-4">
                    <div className="admin-table-shell overflow-x-auto">
                      <table className="min-w-[42rem] w-full text-sm">
                        <thead className="bg-surface-50">
                          <tr>
                            <th className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-500">Shade</th>
                            <th className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-500">Stok</th>
                            <th className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-500">Harga</th>
                            <th className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-500">Status</th>
                            <th className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-500">Aksi</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-surface-200">
                          {isVariantsLoading ? (
                            Array.from({ length: 3 }).map((_, index) => (
                              <tr key={index}>
                                <td className="px-4 py-3 text-ink-500">Memuat...</td>
                                <td className="px-4 py-3 text-ink-500">...</td>
                                <td className="px-4 py-3 text-ink-500">...</td>
                                <td className="px-4 py-3 text-ink-500">...</td>
                                <td className="px-4 py-3 text-left text-ink-500">...</td>
                              </tr>
                            ))
                          ) : variantRows.length > 0 ? (
                            variantRows.map((variant) => (
                              <tr key={variant.id}>
                                <td className="px-4 py-3.5 align-top">
                                  <p className="admin-row-title line-clamp-2">{variant.shade_name}</p>
                                  <p className="admin-row-subtitle">{variant.sku || 'SKU otomatis'}</p>
                                  <p className="mt-1 text-xs text-ink-500">
                                    Supplier: {variant.supplier_name || selectedProduct?.supplier_name || 'Ikuti supplier produk'}
                                  </p>
                                  <p className="mt-1 text-xs text-ink-500">{formatPackageMetrics(variant)}</p>
                                </td>
                                <td className="px-4 py-3.5 align-top">
                                  <div className="flex items-center gap-2">
                                    <input
                                      type="number"
                                      min="0"
                                      value={variantStockDrafts[variant.id] ?? String(variant.stock ?? 0)}
                                      onChange={(event) =>
                                        setVariantStockDrafts((current) => ({
                                          ...current,
                                          [variant.id]: event.target.value,
                                        }))
                                      }
                                      className="w-20 rounded-md border border-surface-200 px-2.5 py-2 text-[13px] text-ink-900 outline-none focus:border-brand-200 focus:ring-2 focus:ring-brand-100"
                                    />
                                    <AdminTableActionButton
                                      tone="primary"
                                      disabled={updateVariantStockMutation.isPending}
                                      onClick={() => handleVariantStockSave(variant)}
                                    >
                                      Simpan
                                    </AdminTableActionButton>
                                  </div>
                                </td>
                                <td className="px-4 py-3.5 align-top text-sm font-medium text-ink-900">
                                  {variant.price !== null ? formatRp(variant.price) : 'Ikut harga produk'}
                                  <p className="mt-1 text-xs font-normal text-ink-500">
                                    {variant.price !== null ? 'Override shade' : 'Warisi harga produk'}
                                  </p>
                                </td>
                                <td className="px-4 py-3.5 align-top">
                                  <AdminStatusBadge variant={getProductStatusMeta(variant.is_active).variant}>
                                    {getProductStatusMeta(variant.is_active).label}
                                  </AdminStatusBadge>
                                </td>
                                <td className="px-4 py-3.5 align-top">
                                  <div className="flex flex-wrap justify-start gap-2">
                                    <AdminTableActionButton
                                      tone="muted"
                                      onClick={() => startVariantEdit(variant)}
                                    >
                                      Edit
                                    </AdminTableActionButton>
                                    <AdminTableActionButton
                                      tone="danger"
                                      onClick={() => handleVariantDelete(variant)}
                                    >
                                      Hapus
                                    </AdminTableActionButton>
                                  </div>
                                </td>
                              </tr>
                            ))
                          ) : (
                            <tr>
                              <td colSpan="5" className="px-4 py-6 text-center text-sm text-ink-500">
                                Belum ada shade. Admin bisa tambah satu shade di form bawah.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <form onSubmit={handleVariantSubmit}>
                    <div className="admin-form-grid">
                      <AdminSectionHeader
                        title={variantMode === 'edit' ? 'Edit shade' : 'Tambah shade'}
                        description="Isi nama shade, SKU, supplier, dan harga override hanya jika memang perlu beda dari produk utama."
                        action={<AdminStatusBadge variant="soft">{variantMode === 'edit' ? 'Mode edit' : 'Shade baru'}</AdminStatusBadge>}
                      />

                      <AdminNote title={variantMode === 'edit' ? 'Shade terpilih' : 'Keterangan shade'}>
                        {variantMode === 'edit'
                          ? 'Perbarui shade seperlunya. Harga override, supplier, dan metrik pengiriman hanya diisi jika memang perlu beda dari produk utama.'
                          : 'Buat shade baru hanya untuk varian yang benar-benar dijual terpisah di operasional dan katalog.'}
                      </AdminNote>

                      <div className="grid gap-3 sm:grid-cols-2">
                        <AdminReadonlyField
                          label="Mode form"
                          value={variantMode === 'edit' ? 'Edit shade' : 'Tambah shade'}
                          helper={editingVariant?.shade_name || 'Shade baru belum dipilih'}
                        />
                        <AdminReadonlyField
                          label="Supplier efektif"
                          value={
                            suppliers.find((item) => String(item.id) === String(variantForm.primary_supplier_id))?.name
                            || editingVariant?.supplier_name
                            || selectedProduct?.supplier_name
                            || 'Ikuti supplier produk'
                          }
                          helper={variantForm.is_active ? 'Shade aktif di katalog' : 'Shade disembunyikan dari katalog'}
                        />
                      </div>

                      <div className="grid gap-4 sm:grid-cols-2">
                        <AdminFormField label="Nama shade">
                          <Input
                            value={variantForm.shade_name}
                            onChange={(event) => setVariantForm((current) => ({ ...current, shade_name: event.target.value }))}
                            placeholder="Contoh: Natural Beige"
                            required
                          />
                        </AdminFormField>

                        <AdminFormField label="SKU shade" helper="Kosongkan kalau mau dibuat otomatis.">
                          <Input
                            value={variantForm.sku}
                            onChange={(event) => setVariantForm((current) => ({ ...current, sku: event.target.value }))}
                            placeholder="Contoh: WCC-WI-001"
                          />
                        </AdminFormField>
                      </div>

                      <div className="grid gap-4 sm:grid-cols-2">
                        <AdminFormField label="Kode warna" helper="Opsional. Pakai format hex, misalnya #F5D7C4.">
                          <Input
                            value={variantForm.shade_code}
                            onChange={(event) => setVariantForm((current) => ({ ...current, shade_code: event.target.value }))}
                            placeholder="Contoh: #F5D7C4"
                          />
                        </AdminFormField>

                        <AdminFormField label="Stok">
                          <Input
                            type="number"
                            min="0"
                            value={variantForm.stock}
                            onChange={(event) => setVariantForm((current) => ({ ...current, stock: event.target.value }))}
                            placeholder="0"
                            required
                          />
                        </AdminFormField>
                      </div>

                      <AdminFormField label="Supplier shade">
                        <select
                          value={variantForm.primary_supplier_id}
                          onChange={(event) => setVariantForm((current) => ({ ...current, primary_supplier_id: event.target.value }))}
                          className={ADMIN_SELECT_CLASS}
                        >
                          <option value="">Ikuti supplier produk</option>
                          {suppliers.map((item) => (
                            <option key={item.id} value={item.id}>
                              {item.name}
                            </option>
                          ))}
                        </select>
                      </AdminFormField>

                      <div className="grid gap-4 sm:grid-cols-2">
                        <AdminFormField label="Harga override" helper="Kosongkan kalau mau ikut harga produk utama.">
                          <Input
                            type="number"
                            min="0"
                            step="0.01"
                            value={variantForm.price}
                            onChange={(event) => setVariantForm((current) => ({ ...current, price: event.target.value }))}
                            placeholder="Opsional"
                          />
                        </AdminFormField>

                        <AdminFormField label="Status shade">
                          <div className="grid grid-cols-2 gap-2">
                            <AdminChoiceButton
                              onClick={() => setVariantForm((current) => ({ ...current, is_active: true }))}
                              active={variantForm.is_active}
                            >
                              Aktif
                            </AdminChoiceButton>
                            <AdminChoiceButton
                              onClick={() => setVariantForm((current) => ({ ...current, is_active: false }))}
                              active={!variantForm.is_active}
                            >
                              Nonaktif
                            </AdminChoiceButton>
                          </div>
                        </AdminFormField>
                      </div>

                      <AdminNote title="Metrik pengiriman shade">
                        <p className="text-sm text-ink-500">
                          Kosongkan kalau shade ini mau ikut bobot dan dimensi dari produk utama.
                        </p>
                        <div className="mt-4 grid gap-4 sm:grid-cols-2">
                          <AdminFormField label="Berat (gram)">
                            <Input
                              type="number"
                              min="1"
                              value={variantForm.weight_grams}
                              onChange={(event) => setVariantForm((current) => ({ ...current, weight_grams: event.target.value }))}
                              placeholder="Opsional"
                            />
                          </AdminFormField>
                          <AdminFormField label="Panjang (cm)">
                            <Input
                              type="number"
                              min="0.1"
                              step="0.01"
                              value={variantForm.length_cm}
                              onChange={(event) => setVariantForm((current) => ({ ...current, length_cm: event.target.value }))}
                              placeholder="Opsional"
                            />
                          </AdminFormField>
                          <AdminFormField label="Lebar (cm)">
                            <Input
                              type="number"
                              min="0.1"
                              step="0.01"
                              value={variantForm.width_cm}
                              onChange={(event) => setVariantForm((current) => ({ ...current, width_cm: event.target.value }))}
                              placeholder="Opsional"
                            />
                          </AdminFormField>
                          <AdminFormField label="Tinggi (cm)">
                            <Input
                              type="number"
                              min="0.1"
                              step="0.01"
                              value={variantForm.height_cm}
                              onChange={(event) => setVariantForm((current) => ({ ...current, height_cm: event.target.value }))}
                              placeholder="Opsional"
                            />
                          </AdminFormField>
                        </div>
                      </AdminNote>
                    </div>

                    <AdminFormActions
                      title={variantMode === 'edit' ? 'Simpan perubahan shade' : 'Tambah shade baru'}
                      note="Shade aktif akan ikut ke stok jual, status katalog, dan mapping supplier di produk ini."
                      primaryAction={(
                        <Button type="submit" size="sm" className={ADMIN_BUTTON_CLASS} disabled={saveVariantMutation.isPending || isVariantsFetching}>
                          {saveVariantMutation.isPending ? 'Menyimpan...' : variantMode === 'edit' ? 'Simpan shade' : 'Tambah shade'}
                        </Button>
                      )}
                      secondaryAction={(
                        <Button type="button" variant="secondary" size="sm" className={ADMIN_BUTTON_CLASS} onClick={resetVariantForm} disabled={saveVariantMutation.isPending}>
                          Reset form
                        </Button>
                      )}
                    />
                  </form>
                </>
              )}
            </>
          )}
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

