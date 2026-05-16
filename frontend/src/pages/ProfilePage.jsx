import { useMemo, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { ArrowLeft, Edit3, LayoutDashboard, Mail, MapPin, Phone, Save, ShoppingBag, UserRound, Users } from 'lucide-react'
import toast from 'react-hot-toast'
import { useAuthStore } from '../store/authStore'
import { logout as apiLogout, updateProfile } from '../services/auth'
import AccountShell from '../components/account/AccountShell'
import {
  ADMIN_BUTTON_CLASS,
  AdminNote,
  AdminPageHeader,
  AdminPanel,
  AdminReadonlyField,
  AdminStatusBadge,
} from '../components/admin/AdminPrimitives'
import Button from '../components/ui/Button'
import Input from '../components/ui/Input'
import Badge from '../components/ui/Badge'

function ProfileField({ label, icon, children, className = '', multiline = false }) {
  const Icon = icon

  return (
    <div className={className}>
      <label className="mb-2 block text-sm font-semibold text-ink-900">{label}</label>
      <div className="relative">
        <Icon
          size={16}
          className={`pointer-events-none absolute left-4 text-brand-400 ${multiline ? 'top-4' : 'top-1/2 -translate-y-1/2'}`}
        />
        {children}
      </div>
    </div>
  )
}

const ADMIN_QUICK_LINKS = [
  { label: 'Dashboard', to: '/admin/dashboard', icon: LayoutDashboard },
  { label: 'Pesanan', to: '/admin/orders', icon: ShoppingBag },
  { label: 'Kelola user', to: '/admin/users', icon: Users },
]

export default function ProfilePage({ embeddedInAdmin = false }) {
  const user = useAuthStore((state) => state.user)
  const setSession = useAuthStore((state) => state.setSession)
  const clearAuth = useAuthStore((state) => state.logout)
  const navigate = useNavigate()

  const initialForm = useMemo(() => ({
    nama: user?.nama || user?.name || '',
    no_telepon: user?.no_telepon || '',
    alamat: user?.alamat || '',
    kota: user?.kota || '',
    kode_pos: user?.kode_pos || '',
    kecamatan: user?.kecamatan || '',
    kelurahan: user?.kelurahan || '',
  }), [user])

  const [form, setForm] = useState(initialForm)
  const [editing, setEditing] = useState(false)
  const [loading, setLoading] = useState(false)

  const normalizedInitialForm = JSON.stringify(initialForm)
  const normalizedCurrentForm = JSON.stringify(form)
  const isDirty = normalizedCurrentForm !== normalizedInitialForm
  const profileFields = [form.nama, form.no_telepon, form.alamat, form.kota, form.kode_pos, form.kecamatan, form.kelurahan]
  const filledFieldCount = profileFields.filter((value) => String(value || '').trim().length > 0).length
  const completionPercent = Math.round((filledFieldCount / profileFields.length) * 100)
  const actionSize = embeddedInAdmin ? 'sm' : 'lg'
  const actionClassName = embeddedInAdmin ? ADMIN_BUTTON_CLASS : ''

  const handleCancelEdit = () => {
    setForm(initialForm)
    setEditing(false)
  }

  const handleSave = async () => {
    setLoading(true)

    try {
      const response = await updateProfile(form)
      const nextUser = {
        ...(user || {}),
        ...(response?.user || response?.data || response || {}),
        nama: response?.user?.nama || response?.nama || form.nama,
        name: response?.user?.name || response?.name || form.nama,
        no_telepon: response?.user?.no_telepon || response?.no_telepon || form.no_telepon,
        alamat: response?.user?.alamat || response?.alamat || form.alamat,
        kota: response?.user?.kota || response?.kota || form.kota,
        kode_pos: response?.user?.kode_pos || response?.kode_pos || form.kode_pos,
        kecamatan: response?.user?.kecamatan || response?.kecamatan || form.kecamatan,
        kelurahan: response?.user?.kelurahan || response?.kelurahan || form.kelurahan,
      }

      setSession(nextUser, { markRecent: false })
      setForm({
        nama: nextUser.nama || nextUser.name || '',
        no_telepon: nextUser.no_telepon || '',
        alamat: nextUser.alamat || '',
        kota: nextUser.kota || '',
        kode_pos: nextUser.kode_pos || '',
        kecamatan: nextUser.kecamatan || '',
        kelurahan: nextUser.kelurahan || '',
      })
      setEditing(false)
      toast.success('Profil berhasil diperbarui.')
    } catch {
      toast.error('Profil belum berhasil diperbarui.')
    } finally {
      setLoading(false)
    }
  }

  const handleLogout = async () => {
    try {
      await apiLogout()
    } catch (error) {
      console.error('[ProfilePage][logout]', error)
    }

    clearAuth()
    navigate('/')
    toast.success('Berhasil keluar')
  }

  if (user?.role === 'admin' && !embeddedInAdmin) {
    return <Navigate to="/admin/profile" replace />
  }

  const actionButtons = editing ? (
    <div className="flex flex-wrap gap-3">
      <Button
        variant="secondary"
        size={actionSize}
        className={actionClassName}
        onClick={handleCancelEdit}
      >
        Batal
      </Button>
      <Button
        size={actionSize}
        className={actionClassName}
        onClick={handleSave}
        disabled={loading || !isDirty}
        iconLeft={<Save size={16} />}
      >
        {loading ? 'Menyimpan...' : 'Simpan Perubahan'}
      </Button>
    </div>
  ) : (
    <Button
      size={actionSize}
      className={actionClassName}
      onClick={() => setEditing(true)}
      iconLeft={<Edit3 size={16} />}
    >
      Edit profil
    </Button>
  )

  if (embeddedInAdmin) {
    return (
      <section className="admin-page">
        <AdminPageHeader
          kicker="Profil admin"
          title="Akun & detail profil"
          note="Update data akun tanpa keluar dari panel admin supaya alurnya tetap nyaman."
          meta={`${completionPercent}% profil lengkap`}
          action={(
            <div className="flex flex-wrap items-center gap-2">
              <Button
                as={Link}
                to="/admin/dashboard"
                variant="secondary"
                size="sm"
                className={ADMIN_BUTTON_CLASS}
                iconLeft={<ArrowLeft size={15} />}
              >
                Kembali ke dashboard
              </Button>
              {actionButtons}
            </div>
          )}
        />

        <div className="grid gap-4 xl:grid-cols-[0.95fr_1.05fr]">
          <AdminPanel className="p-5 sm:p-6">
            <div className="space-y-4">
              <AdminNote title="Ringkasan akun">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex items-center gap-4">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-surface-100 text-base font-semibold text-ink-900">
                      {(user?.nama || user?.name || 'A').charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-base font-semibold text-ink-900">{user?.nama || user?.name || 'Admin'}</p>
                      <p className="truncate text-sm text-ink-500">{user?.email || '-'}</p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <AdminStatusBadge variant="neutral">Akun aktif</AdminStatusBadge>
                        <AdminStatusBadge variant="soft" className="capitalize">{user?.role || 'admin'}</AdminStatusBadge>
                      </div>
                    </div>
                  </div>

                  <AdminStatusBadge variant={editing ? 'neutral' : 'soft'}>
                    {editing ? (isDirty ? 'Ada perubahan' : 'Mode edit') : 'Mode lihat'}
                  </AdminStatusBadge>
                </div>
              </AdminNote>

              <div className="grid gap-3 sm:grid-cols-3">
                <AdminReadonlyField
                  label="Kelengkapan"
                  value={`${completionPercent}%`}
                  helper={`${filledFieldCount} dari ${profileFields.length} field terisi`}
                />
                <AdminReadonlyField
                  label="Telepon"
                  value={form.no_telepon || 'Belum diisi'}
                  helper="Dipakai untuk koordinasi order dan pengiriman"
                />
                <AdminReadonlyField
                  label="Wilayah"
                  value={form.kota || 'Belum diisi'}
                  helper={form.kecamatan || 'Kecamatan belum diisi'}
                />
              </div>
            </div>
          </AdminPanel>

          <AdminPanel className="p-5 sm:p-6">
            <div className="flex h-full flex-col">
              <div className="admin-copy-block">
                <p className="admin-copy-title">Akses cepat admin</p>
                <p className="admin-copy-note">Buka area yang paling sering dipakai tanpa perlu bolak-balik sidebar saat sedang edit profil.</p>
              </div>

              <div className="mt-5 grid gap-3 sm:grid-cols-3 xl:grid-cols-1">
                {ADMIN_QUICK_LINKS.map((item) => {
                  const QuickIcon = item.icon

                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      className="flex items-center gap-3 rounded-xl border border-surface-200 bg-white px-4 py-3 text-left text-sm font-medium text-ink-800 transition hover:border-brand-200 hover:bg-surface-50"
                    >
                      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-surface-50 text-ink-700">
                        <QuickIcon size={16} />
                      </span>
                      {item.label}
                    </Link>
                  )
                })}
              </div>

              <div className="mt-5">
                <AdminReadonlyField
                  label="Peran panel"
                  value="Area kerja operasional"
                  helper="Profil admin diposisikan setara dengan panel kerja lain, bukan halaman akun terpisah."
                />
              </div>
            </div>
          </AdminPanel>
        </div>

        <AdminPanel className="p-5 sm:p-6">
          <ProfileDetailsContent user={user} form={form} setForm={setForm} editing={editing} tone="admin" />
        </AdminPanel>
      </section>
    )
  }

  return (
    <AccountShell
      user={user}
      title="Profil akun"
      description="Atur detail akunmu di sini biar checkout berikutnya jadi lebih cepat."
      actions={actionButtons}
      onLogout={handleLogout}
    >
      <section className="rounded-[1.75rem] border border-surface-200 bg-white p-6 shadow-soft sm:p-8">
        <ProfileDetailsContent user={user} form={form} setForm={setForm} editing={editing} />
      </section>
    </AccountShell>
  )
}

function ProfileDetailsContent({ user, form, setForm, editing, tone = 'account' }) {
  const badgeClassName = tone === 'admin' ? 'px-3 py-1.5 text-xs sm:text-sm' : 'justify-center px-4 py-2 text-sm'
  const summaryClassName = tone === 'admin'
    ? 'rounded-lg border border-surface-200 bg-surface-50/70 p-5'
    : 'rounded-[1.5rem] border border-surface-200 bg-[linear-gradient(180deg,#ffffff_0%,#fcf8f7_100%)] p-5'

  return (
    <>
      <div className="flex flex-col gap-4 border-b border-surface-200 pb-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          {tone === 'admin' ? (
            <>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-500">Info akun</p>
              <h2 className="mt-2 text-xl font-semibold text-ink-900">Detail profil</h2>
            </>
          ) : (
            <>
              <p className="eyebrow">Info akun</p>
              <h2 className="heading-section mt-3">Detail profil</h2>
            </>
          )}
        </div>
        <Badge variant={editing ? 'primary' : 'neutral'} className={badgeClassName}>
          {editing ? 'Sedang diedit' : 'Mode lihat'}
        </Badge>
      </div>

      <div className="mt-6 grid gap-5 md:grid-cols-2">
        <ProfileField label="Nama Lengkap" icon={UserRound}>
          <Input
            value={form.nama}
            onChange={(event) => setForm((current) => ({ ...current, nama: event.target.value }))}
            disabled={!editing}
            className="pl-11 pr-4 disabled:border-surface-200 disabled:bg-surface-50 disabled:text-ink-600"
            placeholder="Nama lengkap"
          />
        </ProfileField>

        <ProfileField label="Email" icon={Mail}>
          <Input
            value={user?.email || ''}
            disabled
            className="pl-11 pr-4 disabled:border-surface-200 disabled:bg-surface-50 disabled:text-ink-600"
          />
        </ProfileField>

        <ProfileField label="Nomor Telepon" icon={Phone}>
          <Input
            value={form.no_telepon}
            onChange={(event) => setForm((current) => ({ ...current, no_telepon: event.target.value }))}
            disabled={!editing}
            className="pl-11 pr-4 disabled:border-surface-200 disabled:bg-surface-50 disabled:text-ink-600"
            placeholder="08xxxxxxxxxx"
          />
        </ProfileField>

        <ProfileField label="Kota" icon={MapPin}>
          <Input
            value={form.kota}
            onChange={(event) => setForm((current) => ({ ...current, kota: event.target.value }))}
            disabled={!editing}
            className="pl-11 pr-4 disabled:border-surface-200 disabled:bg-surface-50 disabled:text-ink-600"
            placeholder="Bekasi"
          />
        </ProfileField>

        <ProfileField label="Kode Pos" icon={MapPin}>
          <Input
            value={form.kode_pos}
            onChange={(event) => setForm((current) => ({ ...current, kode_pos: event.target.value }))}
            disabled={!editing}
            className="pl-11 pr-4 disabled:border-surface-200 disabled:bg-surface-50 disabled:text-ink-600"
            placeholder="17111"
          />
        </ProfileField>

        <ProfileField label="Kecamatan" icon={MapPin}>
          <Input
            value={form.kecamatan}
            onChange={(event) => setForm((current) => ({ ...current, kecamatan: event.target.value }))}
            disabled={!editing}
            className="pl-11 pr-4 disabled:border-surface-200 disabled:bg-surface-50 disabled:text-ink-600"
            placeholder="Bekasi Selatan"
          />
        </ProfileField>

        <ProfileField label="Kelurahan" icon={MapPin}>
          <Input
            value={form.kelurahan}
            onChange={(event) => setForm((current) => ({ ...current, kelurahan: event.target.value }))}
            disabled={!editing}
            className="pl-11 pr-4 disabled:border-surface-200 disabled:bg-surface-50 disabled:text-ink-600"
            placeholder="Kayuringin Jaya"
          />
        </ProfileField>

        <div className={summaryClassName}>
          <p className="text-sm font-bold text-ink-900">Status akses</p>
          <div className="mt-4 space-y-3 text-sm text-ink-600">
            <SummaryRow label="Status akun" value="Aktif" />
            <SummaryRow label="Role" value={user?.role === 'admin' ? 'Admin' : 'Member'} />
            <SummaryRow label="Metode masuk" value={user?.avatar ? 'Google' : 'Email / password'} />
          </div>
        </div>

        <ProfileField label="Alamat" icon={MapPin} className="md:col-span-2" multiline>
          <Input
            as="textarea"
            rows={5}
            value={form.alamat}
            onChange={(event) => setForm((current) => ({ ...current, alamat: event.target.value }))}
            disabled={!editing}
            className="min-h-[9rem] resize-y pl-11 pr-4 pt-4 disabled:border-surface-200 disabled:bg-surface-50 disabled:text-ink-600"
            placeholder="Alamat lengkap pengiriman"
          />
        </ProfileField>
      </div>
    </>
  )
}

function SummaryRow({ label, value }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span>{label}</span>
      <span className="font-semibold text-ink-900">{value}</span>
    </div>
  )
}
