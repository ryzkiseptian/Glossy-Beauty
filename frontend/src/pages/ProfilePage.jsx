import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Edit3, Mail, MapPin, Phone, Save, UserRound } from 'lucide-react'
import toast from 'react-hot-toast'
import { useAuthStore } from '../store/authStore'
import { logout as apiLogout, updateProfile } from '../services/auth'
import AccountShell from '../components/account/AccountShell'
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

export default function ProfilePage() {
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

  return (
    <AccountShell
      user={user}
      title="Profil akun"
      description="Atur detail akunmu di sini biar checkout berikutnya jadi lebih cepat."
      actions={(
        editing ? (
          <div className="flex flex-wrap gap-3">
            <Button
              variant="secondary"
              size="lg"
              onClick={() => {
                setForm(initialForm)
                setEditing(false)
              }}
            >
              Batal
            </Button>
            <Button size="lg" onClick={handleSave} disabled={loading} iconLeft={<Save size={16} />}>
              {loading ? 'Menyimpan...' : 'Simpan Perubahan'}
            </Button>
          </div>
        ) : (
          <Button size="lg" onClick={() => setEditing(true)} iconLeft={<Edit3 size={16} />}>
            Edit profil
          </Button>
        )
      )}
      onLogout={handleLogout}
    >
      <section className="rounded-[1.75rem] border border-surface-200 bg-white p-6 shadow-soft sm:p-8">
        <div className="flex flex-col gap-4 border-b border-surface-200 pb-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="eyebrow">Info akun</p>
            <h2 className="heading-section mt-3">Detail profil</h2>
          </div>
          <Badge variant={editing ? 'primary' : 'neutral'} className="justify-center px-4 py-2 text-sm">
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

          <div className="rounded-[1.5rem] border border-surface-200 bg-[linear-gradient(180deg,#ffffff_0%,#fcf8f7_100%)] p-5">
            <p className="text-sm font-bold text-ink-900">Ringkasan akun</p>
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
      </section>
    </AccountShell>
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
