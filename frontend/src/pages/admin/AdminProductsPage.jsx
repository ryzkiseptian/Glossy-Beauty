import { useEffect, useMemo, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ChevronDown, ChevronUp, Pencil, Plus, RefreshCcw, Search, Trash2 } from 'lucide-react'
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
import { cn } from '../../utils/cn'

const formatRp = (value) => `Rp ${Number(value || 0).toLocaleString('id-ID')}`
const formatSignedRp = (value) => `${value >= 0 ? '+' : '-'} ${formatRp(Math.abs(value))}`
const SELECT_CLASS =
  'w-full rounded-lg border border-surface-200 bg-white px-3 py-2.5 text-sm text-ink-900 outline-none transition focus:border-brand-300 focus:ring-2 focus:ring-brand-100'
const AUTO_INPUT_CLASS = 'bg-surface-50 font-medium text-ink-900'
const ADMIN_BUTTON_CLASS = 'rounded-md'
const DEFAULT_VARIANT_FORM = {
  shade_name: '',
  stock: '0',
  price: '',
  is_active: true,
}

const DEFAULT_FORM = {
  name: '',
  slug: '',
  description: '',
  price: '',
  stock: '0',
  image: '',
  category_id: '',
  brand_id: '',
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
      }
    : {
        label: 'Nonaktif',
        className: 'admin-status-pill admin-status-inactive',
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

  const products = data?.data || []
  const sortedProducts = useMemo(() => [...products].sort(compareProducts), [products])
  const total = data?.total || 0
  const currentPage = data?.current_page || 1
  const lastPage = data?.last_page || 1
  const categories = options?.categories || []
  const brands = options?.brands || []
  const pricing = options?.pricing || { fallback_base: 99000, category_base: {}, brand_adjustment: {} }
  const selectedProduct = sortedProducts.find((product) => product.id === editingId) || null
  const selectedCategory = useMemo(() => findOptionById(categories, form.category_id), [categories, form.category_id])
  const selectedBrand = useMemo(() => findOptionById(brands, form.brand_id), [brands, form.brand_id])
  const slugPreview = useMemo(() => slugify(form.name), [form.name])
  const currentStatusMeta = useMemo(() => getProductStatusMeta(form.is_active), [form.is_active])
  const suggestedPricing = useMemo(
    () => calculateSuggestedPrice(form.category_id, form.brand_id, categories, brands, pricing),
    [brands, categories, form.brand_id, form.category_id, pricing]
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

  const variantRows = variantData?.data || []
  const editingUsesVariants = Boolean(selectedProduct?.has_variants || variantRows.length > 0)
  const totalSellableStock = editingUsesVariants
    ? Number(variantData?.total_stock ?? selectedProduct?.total_stock ?? 0)
    : Number(selectedProduct?.total_stock ?? form.stock ?? 0)
  const activeCount = sortedProducts.filter((product) => product.is_active).length
  const lowStockCount = sortedProducts.filter((product) => {
    const stock = Number(product.total_stock ?? product.stock ?? 0)
    return stock > 0 && stock <= 10
  }).length

  useEffect(() => {
    if (editingId || (!categories.length && !brands.length)) return

    setForm((current) => ({
      ...current,
      category_id: current.category_id || String(categories[0]?.id || ''),
      brand_id: current.brand_id || String(brands[0]?.id || ''),
    }))
  }, [editingId, categories, brands])

  useEffect(() => {
    if (!syncSuggestedPrice || !form.category_id || !form.brand_id) return

    const nextPrice = String(suggestedPricing.total || '')
    setForm((current) => (current.price === nextPrice ? current : { ...current, price: nextPrice }))
  }, [form.brand_id, form.category_id, suggestedPricing.total, syncSuggestedPrice])

  useEffect(() => {
    const nextDrafts = Object.fromEntries(
      variantRows.map((variant) => [variant.id, String(variant.stock ?? 0)])
    )

    setVariantStockDrafts(nextDrafts)
  }, [variantRows])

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
        is_active: variant.is_active,
      }),
    onSuccess: () => {
      toast.success('Stock shade diperbarui')
      queryClient.invalidateQueries({ queryKey: ['admin-products'] })
      queryClient.invalidateQueries({ queryKey: ['admin-product-variants', editingId] })
    },
    onError: (mutationError) => {
      toast.error(resolveErrorMessage(mutationError, 'Gagal memperbarui stock shade'))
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
    resetVariantForm()
    setForm({
      name: product.name || '',
      slug: '',
      description: product.description || '',
      price: String(product.price ?? ''),
      stock: String(product.legacy_stock ?? product.stock ?? 0),
      image: '',
      category_id: String(product.category_id || ''),
      brand_id: String(product.brand_id || ''),
      is_active: Boolean(product.is_active),
    })
  }

  function handleSubmit(event) {
    event.preventDefault()
    saveMutation.mutate(
      editingUsesVariants
        ? { ...form, stock: undefined }
        : form
    )
  }

  function resetVariantForm() {
    setVariantMode('create')
    setEditingVariantId(null)
    setVariantForm(DEFAULT_VARIANT_FORM)
  }

  function startVariantEdit(variant) {
    setVariantMode('edit')
    setEditingVariantId(variant.id)
    setIsShadeSectionOpen(true)
    setVariantForm({
      shade_name: variant.shade_name || '',
      stock: String(variant.stock ?? 0),
      price: variant.price === null || variant.price === undefined ? '' : String(variant.price),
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
      <div className="admin-page-header">
        <div>
          <p className="admin-page-kicker">Catalog control</p>
          <h2 className="admin-page-title">Produk</h2>
          <p className="admin-page-note">Urutan produk mengikuti kategori, brand, lalu nama supaya admin lebih cepat scan data.</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="admin-page-meta">{total} produk</span>
          <Button size="sm" className={ADMIN_BUTTON_CLASS} iconLeft={<Plus size={15} />} onClick={() => resetForm()}>
            Tambah produk
          </Button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <StatBox label="Total produk" value={isLoading ? '...' : total} />
        <StatBox label="Produk aktif" value={isLoading ? '...' : activeCount} />
        <StatBox label="Stok menipis" value={isLoading ? '...' : lowStockCount} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.4fr)_24rem]">
        <div className="admin-panel-clean">
          <div className="border-b border-surface-200 px-4 py-4">
            <div className="admin-toolbar-grid">
              <div className="relative min-w-0 flex-1">
                <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
                <input
                  type="text"
                  value={filters.search}
                  onChange={(event) => setFilters((current) => ({ ...current, page: 1, search: event.target.value }))}
                  placeholder="Cari produk / brand"
                  className="w-full rounded-lg border border-surface-200 bg-white py-2.5 pl-9 pr-3 text-sm text-ink-900 outline-none transition placeholder:text-ink-400 focus:border-brand-300 focus:ring-2 focus:ring-brand-100"
                />
              </div>

              <select
                value={filters.status}
                onChange={(event) => setFilters((current) => ({ ...current, page: 1, status: event.target.value }))}
                className={`${SELECT_CLASS} min-w-0 xl:w-[13rem]`}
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
                onClick={() => queryClient.invalidateQueries({ queryKey: ['admin-products'] })}
              >
                Refresh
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
                  'px-5 py-4 transition hover:bg-surface-50/40',
                  editingId === product.id && 'bg-brand-50/50 ring-1 ring-inset ring-brand-200'
                )}
              >
                <div className="grid gap-3.5">
                  <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 text-base font-semibold leading-6 text-ink-900">
                        {product.loading ? 'Loading...' : product.name}
                      </p>
                      <p className="admin-row-subtitle mt-1 truncate">{product.loading ? '...' : product.slug || '-'}</p>
                      {!product.loading && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          <span className={getProductStatusMeta(product.is_active).className}>
                            {getProductStatusMeta(product.is_active).label}
                          </span>
                          {product.has_variants && Number(product.variants_count) > 1 && (
                            <span className="admin-status-pill admin-status-inactive">
                              {product.variants_count} shade
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-1.5 rounded-lg border border-surface-200 bg-surface-50 px-2 py-2 md:justify-end">
                      <Button
                        variant="outline"
                        size="sm"
                        className={`${ADMIN_BUTTON_CLASS} shrink-0`}
                        iconLeft={<Pencil size={13} />}
                        disabled={product.loading || saveMutation.isPending}
                        onClick={() => startEdit(product)}
                      >
                        Edit
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        iconLeft={<Trash2 size={13} />}
                        className={`${ADMIN_BUTTON_CLASS} shrink-0 text-danger-600 hover:bg-danger-50 hover:text-danger-600`}
                        disabled={product.loading || deleteMutation.isPending}
                        onClick={() => handleDelete(product)}
                      >
                        Hapus
                      </Button>
                    </div>
                  </div>

                  <dl className="grid gap-3 rounded-xl border border-surface-200 bg-surface-50/80 px-4 py-3 sm:grid-cols-2 xl:grid-cols-4">
                    <CompactInfo label="Kategori" value={product.loading ? '...' : product.category_name || '-'} />
                    <CompactInfo label="Brand" value={product.loading ? '...' : product.brand_name || '-'} />
                    <CompactInfo label="Harga" value={product.loading ? '...' : formatRp(product.price)} />
                    <CompactInfo label="Total stok" value={product.loading ? '...' : Number(product.total_stock ?? product.stock ?? 0)} />
                  </dl>
                </div>
              </div>
            ))}
          </div>

          {!isLoading && products.length === 0 && (
            <div className="px-4 py-10 text-center">
              <p className="text-sm font-medium text-ink-900">Tidak ada produk yang cocok.</p>
              <p className="mt-1 text-sm text-ink-500">Coba ubah filter atau tambah produk baru.</p>
            </div>
          )}

          <div className="flex flex-col gap-3 border-t border-surface-200 px-4 py-3 md:flex-row md:items-center md:justify-between">
            <p className="text-sm text-ink-500">
              Menampilkan {products.length} dari {total} produk
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                className={ADMIN_BUTTON_CLASS}
                disabled={currentPage <= 1 || isFetching}
                onClick={() => setFilters((current) => ({ ...current, page: current.page - 1 }))}
              >
                Sebelumnya
              </Button>
              <span className="text-sm text-ink-500">Hal. {currentPage} / {lastPage}</span>
              <Button
                variant="secondary"
                size="sm"
                className={ADMIN_BUTTON_CLASS}
                disabled={currentPage >= lastPage || isFetching}
                onClick={() => setFilters((current) => ({ ...current, page: current.page + 1 }))}
              >
                Berikutnya
              </Button>
            </div>
          </div>
        </div>

        <div className="admin-panel-clean h-fit xl:sticky xl:top-24">
          <div className="admin-panel-section">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-ink-900">{mode === 'edit' ? 'Edit produk' : 'Tambah produk'}</p>
                <p className="mt-1 text-sm text-ink-500">Nama, kategori, brand, harga, stok fallback, status katalog, dan shade per produk.</p>
              </div>
              {mode === 'edit' && (
                <Button variant="ghost" size="sm" className={ADMIN_BUTTON_CLASS} onClick={() => resetForm()}>
                  Batal
                </Button>
              )}
            </div>
            {selectedProduct && (
              <div className="mt-3 space-y-1 text-xs text-ink-500">
                <p>
                  Sedang mengedit: <span className="font-medium text-ink-900">{selectedProduct.name}</span>
                </p>
                <p>
                  Stock jual aktif: <span className="font-medium text-ink-900">{totalSellableStock}</span>
                  {editingUsesVariants ? ' dari variant aktif' : ' dari stock produk'}
                </p>
                {selectedProduct.has_variants && !selectedProduct.has_active_variants && (
                  <p className="text-danger-600">
                    Produk ini punya shade, tapi semuanya sedang nonaktif. Stock jual aktif sekarang 0.
                  </p>
                )}
              </div>
            )}
          </div>

          {isOptionsError ? (
            <div className="px-4 py-4 text-sm text-danger-600">Opsi kategori dan brand belum bisa dimuat.</div>
          ) : (
            <form onSubmit={handleSubmit}>
              <div className="admin-form-grid">
                <Field label="Nama produk">
                  <Input
                    value={form.name}
                    onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
                    placeholder="Contoh: Cushion Soft Matte"
                    required
                  />
                </Field>

                <Field label="Slug otomatis">
                  <div className="rounded-lg border border-surface-200 bg-surface-50 px-3 py-2.5 text-sm text-ink-600">
                    {slugPreview || '-'}
                  </div>
                </Field>

                <Field label="Deskripsi">
                  <Input
                    as="textarea"
                    rows={4}
                    value={form.description}
                    onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))}
                    className="min-h-[110px] resize-y"
                    placeholder="Tulis deskripsi singkat produk..."
                  />
                </Field>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Kategori">
                    <select
                      value={form.category_id}
                      onChange={handleCategoryChange}
                      className={SELECT_CLASS}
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
                  </Field>

                  <Field label="Brand">
                    <select
                      value={form.brand_id}
                      onChange={handleBrandChange}
                      className={SELECT_CLASS}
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
                  </Field>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Harga otomatis">
                    <Input
                      type="number"
                      min="0"
                      step="0.01"
                      value={form.price}
                      readOnly
                      className={AUTO_INPUT_CLASS}
                    />
                  </Field>

                  <Field
                    label={editingUsesVariants ? 'Stock produk (legacy)' : 'Stock produk'}
                    helper={
                      editingUsesVariants
                        ? 'Produk ini sudah punya variant. Stock jual mengikuti total variant aktif dan field ini tidak ikut disimpan saat edit.'
                        : 'Dipakai sebagai stock utama jika produk belum punya variant aktif.'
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
                  </Field>
                </div>

                <Field label="Status katalog">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setForm((current) => ({ ...current, is_active: true }))}
                      className={cn(
                        'rounded-md border px-3 py-2 text-sm font-medium transition',
                        form.is_active
                          ? 'border-brand-200 bg-brand-50 text-brand-600'
                          : 'border-surface-200 bg-white text-ink-600 hover:border-brand-200'
                      )}
                    >
                      Aktif
                    </button>
                    <button
                      type="button"
                      onClick={() => setForm((current) => ({ ...current, is_active: false }))}
                      className={cn(
                        'rounded-md border px-3 py-2 text-sm font-medium transition',
                        !form.is_active
                          ? 'border-surface-200 bg-surface-50 text-ink-900'
                          : 'border-surface-200 bg-white text-ink-600 hover:border-brand-200'
                      )}
                    >
                      Nonaktif
                    </button>
                  </div>
                </Field>

                <div className="admin-summary-grid">
                  <dl className="grid gap-2">
                    <SummaryRow label="Base kategori" value={selectedCategory ? formatRp(suggestedPricing.base) : '-'} />
                    <SummaryRow label="Adjust brand" value={selectedBrand ? formatSignedRp(suggestedPricing.adjustment) : '-'} />
                    <SummaryRow label="Harga final" value={form.price ? formatRp(form.price) : '-'} />
                    <SummaryRow label="Total stock jual" value={totalSellableStock} />
                    {editingUsesVariants && <SummaryRow label="Stock legacy" value={form.stock || '0'} />}
                    <SummaryRow
                      label="Status"
                      value={<span className={currentStatusMeta.className}>{currentStatusMeta.label}</span>}
                    />
                  </dl>
                </div>
              </div>

              <div className="border-t border-surface-200 px-4 py-4">
                <div className="mb-4 text-sm">
                  <p className="font-semibold text-ink-900">Ringkasan</p>
                  <dl className="mt-2 grid gap-2 text-sm text-ink-600">
                    <SummaryRow label="Nama" value={form.name || '-'} />
                    <SummaryRow label="Slug" value={slugPreview || '-'} />
                    <SummaryRow label="Kategori" value={selectedCategory?.name || '-'} />
                    <SummaryRow label="Brand" value={selectedBrand?.name || '-'} />
                    <SummaryRow label="Harga" value={form.price ? formatRp(form.price) : '-'} />
                    <SummaryRow label="Total stock jual" value={totalSellableStock} />
                    {editingUsesVariants && <SummaryRow label="Stock legacy" value={form.stock || '0'} />}
                    <SummaryRow
                      label="Status"
                      value={<span className={currentStatusMeta.className}>{currentStatusMeta.label}</span>}
                    />
                  </dl>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button type="submit" size="sm" className={ADMIN_BUTTON_CLASS} disabled={saveMutation.isPending || isOptionsLoading}>
                    {saveMutation.isPending ? 'Menyimpan...' : mode === 'edit' ? 'Simpan perubahan' : 'Tambah produk'}
                  </Button>
                  <Button type="button" variant="secondary" size="sm" className={ADMIN_BUTTON_CLASS} onClick={() => resetForm()} disabled={saveMutation.isPending}>
                    Reset
                  </Button>
                </div>
              </div>
            </form>
          )}

          {editingId && (
            <>
              <div className="admin-panel-section">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-ink-900">Shade produk</p>
                    <p className="mt-1 text-sm text-ink-500">
                      Tambah satu shade baru tanpa bikin produk baru. Total stock otomatis ikut terhitung.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className={ADMIN_BUTTON_CLASS}
                      iconLeft={isShadeSectionOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                      onClick={() => setIsShadeSectionOpen((current) => !current)}
                    >
                      {isShadeSectionOpen ? 'Ringkas' : 'Lihat shade'}
                    </Button>
                    <Button variant="outline" size="sm" className={ADMIN_BUTTON_CLASS} onClick={resetVariantForm}>
                      Tambah shade
                    </Button>
                  </div>
                </div>
              </div>

              {isShadeSectionOpen && (
                <>
                  <div className="overflow-x-auto border-b border-surface-200">
                    <table className="min-w-full text-sm">
                      <thead className="bg-surface-50">
                        <tr>
                          <th className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-500">Shade</th>
                          <th className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-500">Stock</th>
                          <th className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-500">Harga</th>
                          <th className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-500">Status</th>
                          <th className="px-4 py-3 text-right text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-500">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-surface-200">
                        {isVariantsLoading ? (
                          Array.from({ length: 3 }).map((_, index) => (
                            <tr key={index}>
                              <td className="px-4 py-3 text-ink-500">Loading...</td>
                              <td className="px-4 py-3 text-ink-500">...</td>
                              <td className="px-4 py-3 text-ink-500">...</td>
                              <td className="px-4 py-3 text-ink-500">...</td>
                              <td className="px-4 py-3 text-right text-ink-500">...</td>
                            </tr>
                          ))
                        ) : variantRows.length > 0 ? (
                          variantRows.map((variant) => (
                            <tr key={variant.id}>
                              <td className="px-4 py-3">
                                <p className="admin-row-title">{variant.shade_name}</p>
                                <p className="admin-row-subtitle">{variant.sku || 'SKU otomatis'}</p>
                              </td>
                              <td className="px-4 py-3">
                                <div className="flex items-center gap-2">
                                  <input
                                    type="number"
                                    min="0"
                                    value={variantStockDrafts[variant.id] ?? variant.stock}
                                    onChange={(event) =>
                                      setVariantStockDrafts((current) => ({
                                        ...current,
                                        [variant.id]: event.target.value,
                                      }))
                                    }
                                    className="w-20 rounded-md border border-surface-200 px-2 py-1.5 text-sm text-ink-900 outline-none focus:border-brand-300 focus:ring-2 focus:ring-brand-100"
                                  />
                                  <Button
                                    variant="secondary"
                                    size="sm"
                                    className={ADMIN_BUTTON_CLASS}
                                    disabled={updateVariantStockMutation.isPending}
                                    onClick={() => handleVariantStockSave(variant)}
                                  >
                                    Simpan
                                  </Button>
                                </div>
                              </td>
                              <td className="px-4 py-3 text-sm font-medium text-ink-900">
                                {variant.price !== null ? formatRp(variant.price) : 'Ikut harga produk'}
                              </td>
                              <td className="px-4 py-3">
                                <span className={getProductStatusMeta(variant.is_active).className}>
                                  {getProductStatusMeta(variant.is_active).label}
                                </span>
                              </td>
                              <td className="px-4 py-3">
                                <div className="flex justify-end gap-2">
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    className={ADMIN_BUTTON_CLASS}
                                    onClick={() => startVariantEdit(variant)}
                                  >
                                    Edit
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    className={`${ADMIN_BUTTON_CLASS} text-danger-600 hover:bg-danger-50 hover:text-danger-600`}
                                    onClick={() => handleVariantDelete(variant)}
                                  >
                                    Hapus
                                  </Button>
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

                  <form onSubmit={handleVariantSubmit}>
                    <div className="admin-form-grid">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-sm font-semibold text-ink-900">
                            {variantMode === 'edit' ? 'Edit shade' : 'Tambah shade'}
                          </p>
                          <p className="mt-1 text-sm text-ink-500">
                            Untuk tambah 1 shade baru, cukup isi nama shade, stock, dan opsional harga override.
                          </p>
                        </div>
                        {variantMode === 'edit' && (
                          <Button type="button" variant="ghost" size="sm" className={ADMIN_BUTTON_CLASS} onClick={resetVariantForm}>
                            Batal
                          </Button>
                        )}
                      </div>

                      <div className="grid gap-4 sm:grid-cols-2">
                        <Field label="Nama shade">
                          <Input
                            value={variantForm.shade_name}
                            onChange={(event) => setVariantForm((current) => ({ ...current, shade_name: event.target.value }))}
                            placeholder="Contoh: Natural Beige"
                            required
                          />
                        </Field>

                        <Field label="Stock">
                          <Input
                            type="number"
                            min="0"
                            value={variantForm.stock}
                            onChange={(event) => setVariantForm((current) => ({ ...current, stock: event.target.value }))}
                            placeholder="0"
                            required
                          />
                        </Field>
                      </div>

                      <div className="grid gap-4 sm:grid-cols-2">
                        <Field label="Harga override" helper="Kosongkan kalau mau ikut harga produk utama.">
                          <Input
                            type="number"
                            min="0"
                            step="0.01"
                            value={variantForm.price}
                            onChange={(event) => setVariantForm((current) => ({ ...current, price: event.target.value }))}
                            placeholder="Opsional"
                          />
                        </Field>

                        <Field label="Status shade">
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => setVariantForm((current) => ({ ...current, is_active: true }))}
                              className={cn(
                                'rounded-md border px-3 py-2 text-sm font-medium transition',
                                variantForm.is_active
                                  ? 'border-brand-200 bg-brand-50 text-brand-600'
                                  : 'border-surface-200 bg-white text-ink-600 hover:border-brand-200'
                              )}
                            >
                              Aktif
                            </button>
                            <button
                              type="button"
                              onClick={() => setVariantForm((current) => ({ ...current, is_active: false }))}
                              className={cn(
                                'rounded-md border px-3 py-2 text-sm font-medium transition',
                                !variantForm.is_active
                                  ? 'border-surface-200 bg-surface-50 text-ink-900'
                                  : 'border-surface-200 bg-white text-ink-600 hover:border-brand-200'
                              )}
                            >
                              Nonaktif
                            </button>
                          </div>
                        </Field>
                      </div>
                    </div>

                    <div className="border-t border-surface-200 px-4 py-4">
                      <div className="flex flex-wrap gap-2">
                        <Button type="submit" size="sm" className={ADMIN_BUTTON_CLASS} disabled={saveVariantMutation.isPending || isVariantsFetching}>
                          {saveVariantMutation.isPending ? 'Menyimpan...' : variantMode === 'edit' ? 'Simpan shade' : 'Tambah shade'}
                        </Button>
                        <Button type="button" variant="secondary" size="sm" className={ADMIN_BUTTON_CLASS} onClick={resetVariantForm} disabled={saveVariantMutation.isPending}>
                          Reset
                        </Button>
                      </div>
                    </div>
                  </form>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  )
}

function StatBox({ label, value }) {
  return (
    <div className="rounded-lg border border-surface-200 bg-white px-4 py-3">
      <p className="text-xs font-medium uppercase tracking-[0.12em] text-ink-500">{label}</p>
      <p className="mt-2 text-2xl font-semibold text-ink-900">{value}</p>
    </div>
  )
}

function CompactInfo({ label, value }) {
  return (
    <div className="space-y-1">
      <dt className="text-[10px] font-semibold uppercase tracking-[0.16em] text-ink-500">{label}</dt>
      <dd className="text-[15px] font-semibold text-ink-900">{value}</dd>
    </div>
  )
}

function SummaryRow({ label, value }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <dt className="text-ink-500">{label}</dt>
      <dd className="text-right font-medium text-ink-900">{value}</dd>
    </div>
  )
}

function Field({ label, helper = '', children }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-ink-900">{label}</span>
      {children}
      {helper && <span className="mt-1.5 block text-xs text-ink-500">{helper}</span>}
    </label>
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
