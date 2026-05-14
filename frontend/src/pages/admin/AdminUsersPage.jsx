import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Pencil, Plus, RefreshCcw, Search, Trash2, UserCog } from 'lucide-react'
import toast from 'react-hot-toast'
import {
  createAdminUser,
  deleteAdminUser,
  getAdminUsers,
  updateAdminUser,
} from '../../services/admin'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'
import { InlineLoader } from '../../components/ui/PageState'
import {
  ADMIN_BUTTON_CLASS,
  ADMIN_SELECT_CLASS,
  AdminAuditMeta,
  AdminFormField,
  AdminPageHeader,
  AdminPagination,
  AdminPanel,
  AdminSearchField,
  AdminSectionHeader,
  AdminStatCard,
  AdminStatusBadge,
} from '../../components/admin/AdminPrimitives'

const DEFAULT_FORM = {
  name: '',
  email: '',
  role: 'user',
  password: '',
}

function formatRoleLabel(role) {
  return role === 'admin' ? 'Admin' : 'Member'
}

function resolveErrorMessage(error, fallback) {
  return error?.response?.data?.message || fallback
}

export default function AdminUsersPage() {
  const queryClient = useQueryClient()
  const [filters, setFilters] = useState({ search: '', role: 'all', page: 1 })
  const [editingUserId, setEditingUserId] = useState(null)
  const [form, setForm] = useState(DEFAULT_FORM)

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ['admin-users', filters],
    queryFn: () =>
      getAdminUsers({
        per_page: 10,
        page: filters.page,
        search: filters.search || undefined,
        role: filters.role !== 'all' ? filters.role : undefined,
      }),
  })

  const users = useMemo(() => data?.data || [], [data?.data])
  const total = data?.total || 0
  const currentPage = data?.current_page || 1
  const lastPage = data?.last_page || 1
  const adminCount = users.filter((user) => user.role === 'admin').length

  const saveMutation = useMutation({
    mutationFn: (payload) => (editingUserId ? updateAdminUser(editingUserId, payload) : createAdminUser(payload)),
    onSuccess: (result) => {
      toast.success(editingUserId ? 'Akun berhasil diperbarui' : 'Akun berhasil dibuat')
      queryClient.invalidateQueries({ queryKey: ['admin-users'] })
      startEdit(result)
    },
    onError: (error) => {
      toast.error(resolveErrorMessage(error, editingUserId ? 'Belum bisa memperbarui akun' : 'Belum bisa membuat akun'))
    },
  })

  const deleteMutation = useMutation({
    mutationFn: deleteAdminUser,
    onSuccess: (_, deletedId) => {
      toast.success('Akun berhasil dihapus')
      queryClient.invalidateQueries({ queryKey: ['admin-users'] })

      if (editingUserId === deletedId) {
        resetForm()
      }
    },
    onError: (error) => {
      toast.error(resolveErrorMessage(error, 'Belum bisa menghapus akun'))
    },
  })

  const headingMeta = editingUserId ? 'Edit akses akun' : 'Tambah akun baru'

  function resetForm() {
    setEditingUserId(null)
    setForm(DEFAULT_FORM)
  }

  function startEdit(user) {
    if (!user) return

    setEditingUserId(user.id)
    setForm({
      name: user.name || '',
      email: user.email || '',
      role: user.role || 'user',
      password: '',
    })
  }

  function handleSubmit(event) {
    event.preventDefault()
    saveMutation.mutate(form)
  }

  function handleDelete(user) {
    if (!window.confirm(`Hapus akun ${user.name}?`)) return
    deleteMutation.mutate(user.id)
  }

  return (
    <section className="admin-page">
      <AdminPageHeader
        kicker="Akses akun"
        title="Kelola user"
        note="Tambah, ubah, dan rapikan akses admin maupun member dari panel yang sama."
        meta={`${total} akun`}
      />

      <div className="grid gap-4 xl:grid-cols-[1.1fr_0.9fr]">
        <AdminPanel className="p-4 sm:p-5">
          <div className="admin-toolbar-grid border-b border-surface-200 pb-4">
            <AdminSearchField
              value={filters.search}
              onChange={(event) => setFilters((current) => ({ ...current, page: 1, search: event.target.value }))}
              placeholder="Cari nama atau email"
            />
            <select
              className={ADMIN_SELECT_CLASS}
              value={filters.role}
              onChange={(event) => setFilters((current) => ({ ...current, page: 1, role: event.target.value }))}
            >
              <option value="all">Semua role</option>
              <option value="admin">Admin</option>
              <option value="user">Member</option>
            </select>
            <Button
              variant="secondary"
              iconLeft={<RefreshCcw size={15} />}
              size="sm"
              className={ADMIN_BUTTON_CLASS}
              onClick={() => queryClient.invalidateQueries({ queryKey: ['admin-users'] })}
              disabled={isFetching}
            >
              Muat ulang
            </Button>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <AdminStatCard label="Total akun" value={total} />
            <AdminStatCard label="Admin di halaman ini" value={adminCount} />
            <AdminStatCard label="Halaman" value={`${currentPage}/${lastPage || 1}`} />
          </div>

          <div className="mt-4 admin-table-shell">
            <div className="admin-table-head md:grid-cols-[0.95fr_1fr_1.1fr_0.7fr_0.95fr_0.95fr]">
              <span className="admin-table-label">Aksi</span>
              <span className="admin-table-label">Nama</span>
              <span className="admin-table-label">Email</span>
              <span className="admin-table-label">Role</span>
              <span className="admin-table-label">Dibuat</span>
              <span className="admin-table-label">Diperbarui</span>
            </div>

            <div className="admin-table-body">
              {isLoading ? (
                <div className="px-4 py-8">
                  <InlineLoader label="Memuat data user..." />
                </div>
              ) : users.length === 0 ? (
                <div className="px-4 py-8 text-sm text-ink-500">Belum ada user yang cocok dengan filter ini.</div>
              ) : (
                users.map((user) => (
                  <div key={user.id} className="admin-table-row md:grid-cols-[0.95fr_1fr_1.1fr_0.7fr_0.95fr_0.95fr] md:items-start">
                    <div className="admin-table-actions">
                      <p className="admin-mobile-label">Aksi</p>
                      <Button
                        variant="secondary"
                        size="sm"
                        className={ADMIN_BUTTON_CLASS}
                        iconLeft={<Pencil size={14} />}
                        onClick={() => startEdit(user)}
                      >
                        Edit
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className={ADMIN_BUTTON_CLASS}
                        iconLeft={<Trash2 size={14} />}
                        onClick={() => handleDelete(user)}
                        disabled={deleteMutation.isPending}
                      >
                        Hapus
                      </Button>
                    </div>
                    <div className="admin-table-cell">
                      <p className="admin-mobile-label">Nama</p>
                      <p className="admin-row-title">{user.name}</p>
                    </div>
                    <div className="admin-table-cell">
                      <p className="admin-mobile-label">Email</p>
                      <p className="admin-row-value break-all">{user.email}</p>
                    </div>
                    <div className="admin-table-cell">
                      <p className="admin-mobile-label">Role</p>
                      <AdminStatusBadge variant={user.role === 'admin' ? 'neutral' : 'soft'} className="capitalize">
                        {formatRoleLabel(user.role)}
                      </AdminStatusBadge>
                    </div>
                    <div className="admin-table-cell">
                      <p className="admin-mobile-label">Dibuat</p>
                      <AdminAuditMeta date={user.created_at} actorName={user.created_by_name} fallbackActor="Registrasi / sistem" />
                    </div>
                    <div className="admin-table-cell">
                      <p className="admin-mobile-label">Diperbarui</p>
                      <AdminAuditMeta
                        date={user.updated_at || user.created_at}
                        actorName={user.updated_by_name}
                        fallbackActor="Belum ada update admin"
                      />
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
            onPrev={() => setFilters((current) => ({ ...current, page: current.page - 1 }))}
            onNext={() => setFilters((current) => ({ ...current, page: current.page + 1 }))}
          />
        </AdminPanel>

        <AdminPanel className="admin-editor-panel p-4 sm:p-5">
          <div className="border-b border-surface-200 pb-4">
            <AdminSectionHeader
              title={headingMeta}
              description="Atur akses admin dan member dari panel yang sama biar lebih rapi."
              action={(
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-50 text-brand-500">
                  <UserCog size={18} />
                </div>
              )}
            />
          </div>

          <form className="mt-5 space-y-4" onSubmit={handleSubmit}>
            <AdminFormField label="Nama">
              <Input
                value={form.name}
                onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
                placeholder="Nama akun"
              />
            </AdminFormField>

            <AdminFormField label="Email">
              <Input
                type="email"
                value={form.email}
                onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))}
                placeholder="email@domain.com"
              />
            </AdminFormField>

            <AdminFormField label="Role">
              <select
                className={ADMIN_SELECT_CLASS}
                value={form.role}
                onChange={(event) => setForm((current) => ({ ...current, role: event.target.value }))}
              >
                <option value="user">Member</option>
                <option value="admin">Admin</option>
              </select>
            </AdminFormField>

            <AdminFormField label={editingUserId ? 'Password baru (opsional)' : 'Password awal'}>
              <Input
                type="password"
                value={form.password}
                onChange={(event) => setForm((current) => ({ ...current, password: event.target.value }))}
                placeholder={editingUserId ? 'Kosongkan jika tidak ingin mengubah password' : 'Minimal 8 karakter'}
              />
            </AdminFormField>

            <div className="flex flex-wrap gap-2 pt-2">
              <Button
                type="submit"
                className={ADMIN_BUTTON_CLASS}
                iconLeft={editingUserId ? <Pencil size={14} /> : <Plus size={14} />}
                disabled={saveMutation.isPending}
              >
                {saveMutation.isPending ? 'Menyimpan...' : editingUserId ? 'Simpan perubahan' : 'Tambah akun'}
              </Button>
              <Button type="button" variant="secondary" className={ADMIN_BUTTON_CLASS} onClick={resetForm}>
                Kosongkan
              </Button>
            </div>
          </form>
        </AdminPanel>
      </div>
    </section>
  )
}
