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
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'
import { InlineLoader } from '../../components/ui/PageState'

const ADMIN_BADGE_CLASS = 'rounded-md px-2 py-1 text-[10px] font-medium tracking-normal'
const SELECT_CLASS =
  'w-full rounded-2xl border border-brand-200 bg-white px-4 py-3 text-sm text-ink-900 outline-none transition focus:border-brand-300 focus:ring-4 focus:ring-brand-100'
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
      <div className="admin-page-header">
        <div>
          <p className="admin-page-kicker">Akses akun</p>
          <h2 className="admin-page-title">Kelola user</h2>
        </div>
        <span className="admin-page-meta">{total} akun</span>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.1fr_0.9fr]">
        <div className="admin-panel-clean p-4 sm:p-5">
          <div className="flex flex-col gap-3 border-b border-surface-200 pb-4 sm:flex-row">
            <div className="relative flex-1">
              <Search size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-400" />
              <Input
                value={filters.search}
                onChange={(event) => setFilters((current) => ({ ...current, page: 1, search: event.target.value }))}
                className="pl-11"
                placeholder="Cari nama atau email"
              />
            </div>
            <select
              className={SELECT_CLASS}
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
              onClick={() => queryClient.invalidateQueries({ queryKey: ['admin-users'] })}
              disabled={isFetching}
            >
              Muat ulang
            </Button>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <StatCard label="Total akun" value={total} />
            <StatCard label="Admin di halaman ini" value={adminCount} />
            <StatCard label="Halaman" value={`${currentPage}/${lastPage || 1}`} />
          </div>

          <div className="mt-4 admin-table-shell">
            <div className="admin-table-head md:grid-cols-[1fr_1.2fr_0.7fr_0.9fr]">
              <span className="admin-table-label">Nama</span>
              <span className="admin-table-label">Email</span>
              <span className="admin-table-label">Role</span>
              <span className="admin-table-label">Aksi</span>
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
                  <div key={user.id} className="grid gap-3 px-4 py-3 md:grid-cols-[1fr_1.2fr_0.7fr_0.9fr] md:items-center">
                    <div>
                      <p className="admin-mobile-label">Nama</p>
                      <p className="admin-row-title">{user.name}</p>
                    </div>
                    <div>
                      <p className="admin-mobile-label">Email</p>
                      <p className="admin-row-value break-all">{user.email}</p>
                    </div>
                    <div>
                      <p className="admin-mobile-label">Role</p>
                      <Badge variant={user.role === 'admin' ? 'neutral' : 'soft'} className={`${ADMIN_BADGE_CLASS} capitalize`}>
                        {formatRoleLabel(user.role)}
                      </Badge>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button variant="secondary" size="sm" iconLeft={<Pencil size={14} />} onClick={() => startEdit(user)}>
                        Edit
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        iconLeft={<Trash2 size={14} />}
                        onClick={() => handleDelete(user)}
                        disabled={deleteMutation.isPending}
                      >
                        Hapus
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {lastPage > 1 && (
            <div className="mt-4 flex items-center justify-between gap-3">
              <Button
                variant="secondary"
                size="sm"
                disabled={currentPage <= 1}
                onClick={() => setFilters((current) => ({ ...current, page: current.page - 1 }))}
              >
                Sebelumnya
              </Button>
              <span className="text-sm text-ink-500">Halaman {currentPage} dari {lastPage}</span>
              <Button
                variant="secondary"
                size="sm"
                disabled={currentPage >= lastPage}
                onClick={() => setFilters((current) => ({ ...current, page: current.page + 1 }))}
              >
                Berikutnya
              </Button>
            </div>
          )}
        </div>

        <div className="admin-panel-clean p-4 sm:p-5">
          <div className="flex items-start justify-between gap-3 border-b border-surface-200 pb-4">
            <div>
              <p className="text-sm font-semibold text-ink-900">{headingMeta}</p>
              <p className="text-xs text-ink-500">
                Atur akses admin dan member dari panel yang sama biar lebih rapi.
              </p>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-50 text-brand-500">
              <UserCog size={18} />
            </div>
          </div>

          <form className="mt-5 space-y-4" onSubmit={handleSubmit}>
            <div>
              <label className="mb-2 block text-sm font-medium text-ink-800">Nama</label>
              <Input
                value={form.name}
                onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
                placeholder="Nama akun"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-ink-800">Email</label>
              <Input
                type="email"
                value={form.email}
                onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))}
                placeholder="email@domain.com"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-ink-800">Role</label>
              <select
                className={SELECT_CLASS}
                value={form.role}
                onChange={(event) => setForm((current) => ({ ...current, role: event.target.value }))}
              >
                <option value="user">Member</option>
                <option value="admin">Admin</option>
              </select>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-ink-800">
                {editingUserId ? 'Password baru (opsional)' : 'Password awal'}
              </label>
              <Input
                type="password"
                value={form.password}
                onChange={(event) => setForm((current) => ({ ...current, password: event.target.value }))}
                placeholder={editingUserId ? 'Kosongkan jika tidak ingin mengubah password' : 'Minimal 8 karakter'}
              />
            </div>

            <div className="flex flex-wrap gap-2 pt-2">
              <Button type="submit" iconLeft={editingUserId ? <Pencil size={14} /> : <Plus size={14} />} disabled={saveMutation.isPending}>
                {saveMutation.isPending ? 'Menyimpan...' : editingUserId ? 'Simpan perubahan' : 'Tambah akun'}
              </Button>
              <Button type="button" variant="secondary" onClick={resetForm}>
                Kosongkan
              </Button>
            </div>
          </form>
        </div>
      </div>
    </section>
  )
}

function StatCard({ label, value }) {
  return (
    <div className="rounded-3xl border border-surface-200 bg-surface-50 px-4 py-4">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-500">{label}</p>
      <p className="mt-2 text-2xl font-bold text-ink-900">{value}</p>
    </div>
  )
}
