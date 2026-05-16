import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Pencil, Plus, RefreshCcw, Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'
import {
  createAdminBrand,
  createAdminCategory,
  deleteAdminBrand,
  deleteAdminCategory,
  getAdminBrands,
  getAdminCategories,
  updateAdminBrand,
  updateAdminCategory,
} from '../../services/admin'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'
import { InlineLoader } from '../../components/ui/PageState'
import {
  ADMIN_BUTTON_CLASS,
  AdminAuditMeta,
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

const DEFAULT_CATEGORY_FORM = {
  name: '',
  slug: '',
  description: '',
}

const DEFAULT_BRAND_FORM = {
  name: '',
  slug: '',
  description: '',
  logo: '',
}

function resolveErrorMessage(error, fallback) {
  return error?.response?.data?.message || fallback
}

function CatalogMetaSection({
  title,
  description,
  kicker,
  items,
  total,
  currentPage,
  lastPage,
  isLoading,
  isFetching,
  filters,
  onFilterChange,
  onRefresh,
  editingId,
  form,
  onFormChange,
  onEdit,
  onReset,
  onDelete,
  onSubmit,
  savePending,
  deletePending,
  extraField = null,
}) {
  const usedCount = items.filter((item) => item.products_count > 0).length
  const activeItem = editingId ? items.find((item) => String(item.id) === String(editingId)) || null : null

  return (
    <div className="grid gap-4 xl:grid-cols-[1.1fr_0.9fr]">
      <AdminPanel className="p-4 sm:p-5">
        <div className="admin-toolbar-grid border-b border-surface-200 pb-4">
          <AdminSearchField
            value={filters.search}
            onChange={(event) => onFilterChange((current) => ({ ...current, page: 1, search: event.target.value }))}
            placeholder={`Cari ${title.toLowerCase()}`}
          />
          <Button
            variant="secondary"
            iconLeft={<RefreshCcw size={15} />}
            size="sm"
            className={ADMIN_BUTTON_CLASS}
            onClick={onRefresh}
            disabled={isFetching}
          >
            Muat ulang
          </Button>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <AdminStatCard label={`Total ${kicker}`} value={total} />
          <AdminStatCard label="Sedang dipakai" value={usedCount} />
          <AdminStatCard label="Halaman" value={`${currentPage}/${lastPage || 1}`} />
        </div>

        <div className="mt-4 admin-table-shell">
          <div className="admin-table-head xl:grid-cols-[0.62fr_1.3fr_0.72fr_0.88fr]">
            <span className="admin-table-label">Aksi</span>
            <span className="admin-table-label">Nama</span>
            <span className="admin-table-label">Dipakai</span>
            <span className="admin-table-label">Aktivitas</span>
          </div>

          <div className="admin-table-body">
            {isLoading ? (
              <div className="px-4 py-8">
                <InlineLoader label={`Memuat ${title.toLowerCase()}...`} />
              </div>
            ) : items.length === 0 ? (
              <div className="px-4 py-8 text-sm text-ink-500">Belum ada data yang cocok dengan pencarian ini.</div>
            ) : (
              items.map((item) => (
                <div key={item.id} className="admin-table-row xl:grid-cols-[0.62fr_1.3fr_0.72fr_0.88fr] xl:items-start">
                  <div className="admin-table-actions">
                    <p className="admin-mobile-label">Aksi</p>
                    <AdminTableActionButton
                      tone="muted"
                      iconLeft={<Pencil size={14} />}
                      onClick={() => onEdit(item)}
                    >
                      Edit
                    </AdminTableActionButton>
                    <AdminTableActionButton
                      tone="danger"
                      iconLeft={<Trash2 size={14} />}
                      onClick={() => onDelete(item)}
                      disabled={deletePending}
                    >
                      Hapus
                    </AdminTableActionButton>
                  </div>

                  <div className="admin-table-cell">
                    <p className="admin-mobile-label">Nama</p>
                    <p className="admin-row-title">{item.name}</p>
                    <p className="admin-row-value break-all">{item.slug}</p>
                    {item.description && <p className="admin-row-subtitle mt-2 line-clamp-2">{item.description}</p>}
                  </div>

                  <div className="admin-table-cell">
                    <p className="admin-mobile-label">Dipakai</p>
                    <AdminStatusBadge variant={item.products_count > 0 ? 'neutral' : 'soft'}>
                      {item.products_count} produk
                    </AdminStatusBadge>
                  </div>

                  <div className="admin-table-cell">
                    <p className="admin-mobile-label">Aktivitas</p>
                    <AdminAuditMeta date={item.updated_at} actorName={item.updated_by_name} fallbackActor="Belum ada update admin" />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <AdminPagination
          currentPage={currentPage}
          lastPage={lastPage}
          isBusy={isFetching}
          onPrev={() => onFilterChange((current) => ({ ...current, page: current.page - 1 }))}
          onNext={() => onFilterChange((current) => ({ ...current, page: current.page + 1 }))}
        />
      </AdminPanel>

      <AdminPanel className="admin-editor-panel p-4 sm:p-5">
        <div className="border-b border-surface-200 pb-4">
          <AdminSectionHeader
            title={editingId ? `Edit ${title.toLowerCase()}` : `Tambah ${title.toLowerCase()}`}
            description={description}
            action={<AdminStatusBadge variant="soft">{editingId ? 'Mode edit' : `Tambah ${kicker}`}</AdminStatusBadge>}
          />
        </div>

        <form onSubmit={onSubmit}>
          <div className="admin-form-grid">
            <AdminNote title={editingId ? `${title} terpilih` : `Keterangan ${title.toLowerCase()}`}>
              {editingId
                ? `${activeItem?.name || 'Data ini'} sedang dibuka untuk diperbarui. Jaga nama dan deskripsi tetap ringkas supaya katalog mudah discan.`
                : `Isi ${title.toLowerCase()} seperlunya sebagai struktur katalog. Detail panjang lebih baik disimpan di dokumentasi internal, bukan di metadata ini.`}
            </AdminNote>

            <div className="grid gap-3 sm:grid-cols-2">
              <AdminReadonlyField
                label="Mode panel"
                value={editingId ? `Edit ${kicker}` : `Tambah ${kicker}`}
                helper={editingId ? 'Perubahan akan memperbarui metadata yang ada' : 'Metadata baru akan muncul di form produk setelah disimpan'}
              />
              <AdminReadonlyField
                label="Sedang dipakai"
                value={activeItem ? `${activeItem.products_count || 0} produk` : `${usedCount} ${kicker}`}
                helper={activeItem ? (activeItem.slug || 'Belum ada slug') : 'Jumlah entitas yang sudah aktif dipakai'}
              />
            </div>

            <AdminFormField label="Nama">
              <Input
                value={form.name}
                onChange={(event) => onFormChange((current) => ({ ...current, name: event.target.value }))}
                placeholder={`Nama ${title.toLowerCase()}`}
              />
            </AdminFormField>

            <AdminFormField label="Slug" helper="Opsional. Kosongkan agar dibuat otomatis dari nama.">
              <Input
                value={form.slug}
                onChange={(event) => onFormChange((current) => ({ ...current, slug: event.target.value }))}
                placeholder="slug-otomatis"
              />
            </AdminFormField>

            <AdminFormField label="Deskripsi">
              <Input
                as="textarea"
                rows={4}
                value={form.description}
                onChange={(event) => onFormChange((current) => ({ ...current, description: event.target.value }))}
                placeholder={`Catatan singkat tentang ${title.toLowerCase()}`}
                className="min-h-[120px] rounded-lg"
              />
            </AdminFormField>

            {extraField}
          </div>

          <AdminFormActions
            title={editingId ? 'Simpan perubahan data' : `Tambah ${title.toLowerCase()}`}
            note={`Nama, slug, dan deskripsi ${title.toLowerCase()} akan dipakai lintas modul katalog.`}
            primaryAction={(
              <Button
                type="submit"
                className={ADMIN_BUTTON_CLASS}
                iconLeft={editingId ? <Pencil size={14} /> : <Plus size={14} />}
                disabled={savePending}
              >
                {savePending ? 'Menyimpan...' : editingId ? 'Simpan perubahan' : `Tambah ${title.toLowerCase()}`}
              </Button>
            )}
            secondaryAction={(
              <Button type="button" variant="secondary" className={ADMIN_BUTTON_CLASS} onClick={onReset}>
                Reset form
              </Button>
            )}
          />
        </form>
      </AdminPanel>
    </div>
  )
}

export default function AdminCatalogMetaPage() {
  const queryClient = useQueryClient()
  const [categoryFilters, setCategoryFilters] = useState({ search: '', page: 1 })
  const [brandFilters, setBrandFilters] = useState({ search: '', page: 1 })
  const [editingCategoryId, setEditingCategoryId] = useState(null)
  const [editingBrandId, setEditingBrandId] = useState(null)
  const [categoryForm, setCategoryForm] = useState(DEFAULT_CATEGORY_FORM)
  const [brandForm, setBrandForm] = useState(DEFAULT_BRAND_FORM)

  const { data: categoryData, isLoading: isCategoryLoading, isFetching: isCategoryFetching } = useQuery({
    queryKey: ['admin-categories', categoryFilters],
    queryFn: () =>
      getAdminCategories({
        per_page: 10,
        page: categoryFilters.page,
        search: categoryFilters.search || undefined,
      }),
  })

  const { data: brandData, isLoading: isBrandLoading, isFetching: isBrandFetching } = useQuery({
    queryKey: ['admin-brands', brandFilters],
    queryFn: () =>
      getAdminBrands({
        per_page: 10,
        page: brandFilters.page,
        search: brandFilters.search || undefined,
      }),
  })

  const categories = useMemo(() => categoryData?.data || [], [categoryData?.data])
  const brands = useMemo(() => brandData?.data || [], [brandData?.data])

  const refreshProductOptions = () => queryClient.invalidateQueries({ queryKey: ['admin-product-options'] })

  const categoryMutation = useMutation({
    mutationFn: (payload) =>
      editingCategoryId ? updateAdminCategory(editingCategoryId, payload) : createAdminCategory(payload),
    onSuccess: (result) => {
      toast.success(editingCategoryId ? 'Kategori berhasil diperbarui' : 'Kategori berhasil dibuat')
      queryClient.invalidateQueries({ queryKey: ['admin-categories'] })
      refreshProductOptions()
      startCategoryEdit(result)
    },
    onError: (error) => {
      toast.error(resolveErrorMessage(error, editingCategoryId ? 'Belum bisa memperbarui kategori' : 'Belum bisa membuat kategori'))
    },
  })

  const deleteCategoryMutation = useMutation({
    mutationFn: deleteAdminCategory,
    onSuccess: (_, deletedId) => {
      toast.success('Kategori berhasil dihapus')
      queryClient.invalidateQueries({ queryKey: ['admin-categories'] })
      refreshProductOptions()

      if (editingCategoryId === deletedId) {
        resetCategoryForm()
      }
    },
    onError: (error) => {
      toast.error(resolveErrorMessage(error, 'Belum bisa menghapus kategori'))
    },
  })

  const brandMutation = useMutation({
    mutationFn: (payload) => (editingBrandId ? updateAdminBrand(editingBrandId, payload) : createAdminBrand(payload)),
    onSuccess: (result) => {
      toast.success(editingBrandId ? 'Brand berhasil diperbarui' : 'Brand berhasil dibuat')
      queryClient.invalidateQueries({ queryKey: ['admin-brands'] })
      refreshProductOptions()
      startBrandEdit(result)
    },
    onError: (error) => {
      toast.error(resolveErrorMessage(error, editingBrandId ? 'Belum bisa memperbarui brand' : 'Belum bisa membuat brand'))
    },
  })

  const deleteBrandMutation = useMutation({
    mutationFn: deleteAdminBrand,
    onSuccess: (_, deletedId) => {
      toast.success('Brand berhasil dihapus')
      queryClient.invalidateQueries({ queryKey: ['admin-brands'] })
      refreshProductOptions()

      if (editingBrandId === deletedId) {
        resetBrandForm()
      }
    },
    onError: (error) => {
      toast.error(resolveErrorMessage(error, 'Belum bisa menghapus brand'))
    },
  })

  function resetCategoryForm() {
    setEditingCategoryId(null)
    setCategoryForm(DEFAULT_CATEGORY_FORM)
  }

  function resetBrandForm() {
    setEditingBrandId(null)
    setBrandForm(DEFAULT_BRAND_FORM)
  }

  function startCategoryEdit(category) {
    if (!category) return

    setEditingCategoryId(category.id)
    setCategoryForm({
      name: category.name || '',
      slug: category.slug || '',
      description: category.description || '',
    })
  }

  function startBrandEdit(brand) {
    if (!brand) return

    setEditingBrandId(brand.id)
    setBrandForm({
      name: brand.name || '',
      slug: brand.slug || '',
      description: brand.description || '',
      logo: brand.logo || '',
    })
  }

  function handleDeleteCategory(category) {
    if (!window.confirm(`Hapus kategori ${category.name}?`)) return
    deleteCategoryMutation.mutate(category.id)
  }

  function handleDeleteBrand(brand) {
    if (!window.confirm(`Hapus brand ${brand.name}?`)) return
    deleteBrandMutation.mutate(brand.id)
  }

  return (
    <section className="admin-page space-y-4">
      <AdminPageHeader
        kicker="Struktur katalog"
        title="Kelola kategori & brand"
        note="Rapikan metadata katalog agar form produk, filter, dan pricing rule tetap konsisten saat scale."
        meta={`${(categoryData?.total || 0) + (brandData?.total || 0)} entitas`}
      />

      <CatalogMetaSection
        title="Kategori"
        kicker="kategori"
        description="Kelompokkan produk dengan kategori yang rapi supaya filter dan pricing lebih mudah dikelola."
        items={categories}
        total={categoryData?.total || 0}
        currentPage={categoryData?.current_page || 1}
        lastPage={categoryData?.last_page || 1}
        isLoading={isCategoryLoading}
        isFetching={isCategoryFetching}
        filters={categoryFilters}
        onFilterChange={setCategoryFilters}
        onRefresh={() => queryClient.invalidateQueries({ queryKey: ['admin-categories'] })}
        editingId={editingCategoryId}
        form={categoryForm}
        onFormChange={setCategoryForm}
        onEdit={startCategoryEdit}
        onReset={resetCategoryForm}
        onDelete={handleDeleteCategory}
        onSubmit={(event) => {
          event.preventDefault()
          categoryMutation.mutate(categoryForm)
        }}
        savePending={categoryMutation.isPending}
        deletePending={deleteCategoryMutation.isPending}
      />

      <CatalogMetaSection
        title="Brand"
        kicker="brand"
        description="Simpan identitas brand agar katalog dan rekomendasi harga tetap punya acuan utama yang jelas."
        items={brands}
        total={brandData?.total || 0}
        currentPage={brandData?.current_page || 1}
        lastPage={brandData?.last_page || 1}
        isLoading={isBrandLoading}
        isFetching={isBrandFetching}
        filters={brandFilters}
        onFilterChange={setBrandFilters}
        onRefresh={() => queryClient.invalidateQueries({ queryKey: ['admin-brands'] })}
        editingId={editingBrandId}
        form={brandForm}
        onFormChange={setBrandForm}
        onEdit={startBrandEdit}
        onReset={resetBrandForm}
        onDelete={handleDeleteBrand}
        onSubmit={(event) => {
          event.preventDefault()
          brandMutation.mutate(brandForm)
        }}
        savePending={brandMutation.isPending}
        deletePending={deleteBrandMutation.isPending}
        extraField={(
          <AdminFormField label="URL logo" helper="Opsional. Bisa diisi link CDN atau storage image brand.">
            <Input
              value={brandForm.logo}
              onChange={(event) => setBrandForm((current) => ({ ...current, logo: event.target.value }))}
              placeholder="https://cdn.domain.com/logo-brand.png"
            />
          </AdminFormField>
        )}
      />
    </section>
  )
}
