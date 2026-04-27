import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowRight, CheckCircle2, Eye, EyeOff, Lock, Mail, ShieldCheck, User } from 'lucide-react'
import toast from 'react-hot-toast'
import { useAuthStore } from '../store/authStore'
import { register } from '../services/auth'
import { getApiOrigin } from '../config/api'
import { getPostLoginPath } from '../utils/authRedirect'
import { extractPendingPostLoginPath, savePendingPostLoginPath } from '../utils/pendingAuthRedirect'
import AuthShell from '../components/ui/AuthShell'
import Button from '../components/ui/Button'
import Input from '../components/ui/Input'

const STRENGTH_META = {
  0: { label: 'Belum diisi', color: 'bg-surface-200' },
  1: { label: 'Masih lemah', color: 'bg-red-400' },
  2: { label: 'Lumayan aman', color: 'bg-orange-400' },
  3: { label: 'Aman', color: 'bg-amber-400' },
  4: { label: 'Kuat', color: 'bg-emerald-500' },
}

function getStrength(password) {
  if (!password) return 0
  let score = 0
  if (password.length >= 8) score += 1
  if (/[A-Z]/.test(password)) score += 1
  if (/[0-9]/.test(password)) score += 1
  if (/[^A-Za-z0-9]/.test(password)) score += 1
  return score
}

function SocialButton({ onClick, icon, label }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={label.includes('Memproses')}
      className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl border border-surface-200 bg-white px-4 text-sm font-semibold text-ink-900 transition hover:-translate-y-0.5 hover:border-brand-200 hover:bg-surface-50 hover:text-brand-600"
    >
      {icon}
      <span>{label}</span>
    </button>
  )
}

function Field({ label, icon, children, helper }) {
  const Icon = icon

  return (
    <label className="block">
      <span className="mb-2 block text-sm font-semibold text-ink-900">{label}</span>
      <div className="relative">
        <Icon size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-brand-400" />
        {children}
      </div>
      {helper && <span className="mt-2 block text-xs text-ink-500">{helper}</span>}
    </label>
  )
}

export default function RegisterPage() {
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    password_confirmation: '',
  })
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [agreeTerms, setAgreeTerms] = useState(false)
  const [loading, setLoading] = useState(false)
  const [googleLoading, setGoogleLoading] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()
  const hydrated = useAuthStore((state) => state.hydrated)
  const user = useAuthStore((state) => state.user)

  const oauthBaseUrl = getApiOrigin()
  const strength = getStrength(form.password)
  const passwordMatch = Boolean(form.password_confirmation) && form.password === form.password_confirmation

  useEffect(() => {
    const pendingPath = extractPendingPostLoginPath(location.state)

    if (pendingPath) {
      savePendingPostLoginPath(pendingPath)
    }
  }, [location.state])

  useEffect(() => {
    if (!hydrated || !user) return

    navigate(getPostLoginPath(user), { replace: true })
  }, [hydrated, user, navigate])

  const handleSubmit = async (event) => {
    event.preventDefault()

    if (form.password !== form.password_confirmation) {
      toast.error('Passwordnya belum sama.')
      return
    }

    if (!agreeTerms) {
      toast.error('Centang syarat dan ketentuannya terlebih dahulu.')
      return
    }

    setLoading(true)

    try {
      const response = await register({
        ...form,
        email: form.email.trim(),
      })

      if (response.step === 'otp_required' && response.email && response.request_token) {
        toast.success(response.message || 'Akun berhasil dibuat. Lanjut verifikasi OTP.')
        const pendingPath = extractPendingPostLoginPath(location.state)

        if (pendingPath) {
          savePendingPostLoginPath(pendingPath)
        }
        navigate(
          `/login?step=otp&email=${encodeURIComponent(response.email)}&request_token=${encodeURIComponent(response.request_token)}&retry_after=${encodeURIComponent(response.retry_after || 60)}&intent=${encodeURIComponent(response.intent || 'register')}`,
          { replace: true, state: location.state }
        )
        return
      }

      throw new Error('REGISTER_FLOW_INVALID')
    } catch (error) {
      const errors = error.response?.data?.errors

      if (errors) {
        Object.values(errors).flat().forEach((message) => toast.error(message))
      } else {
        toast.error(
          error.message === 'REGISTER_FLOW_INVALID'
            ? 'Akun berhasil dibuat, tapi verifikasi OTP belum siap. Coba login lagi.'
            : error.response?.data?.message || 'Belum bisa membuat akun.'
        )
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthShell
      eyebrow="Buat akun"
      title="Buat akun untuk mulai belanja"
      description="Keranjang, pesanan, dan checkout akan lebih mudah diakses setiap kali kamu kembali."
      sideTitle="Mulai dengan akun yang terasa rapi dan personal."
      sideDescription="Setelah daftar, pilihanmu tersimpan lebih baik dan checkout jadi lebih praktis saat kamu kembali."
      sideImage="/images/Auth/register-banner.jpeg"
      sideImagePosition="center 18%"
      sideImagePositionMobile="center 18%"
      sideImagePositionDesktop="52% 24%"
      sideOverlayClass="bg-[linear-gradient(155deg,rgba(32,22,26,0.58)_0%,rgba(109,72,83,0.34)_46%,rgba(240,214,202,0.16)_100%)]"
      footer={(
        <p className="text-sm text-ink-600">
          Sudah punya akun?{' '}
          <Link to="/login" state={location.state} className="font-semibold text-brand-600 transition hover:text-brand-700">
            Masuk
          </Link>
        </p>
      )}
    >
      <div className="grid gap-3">
        <SocialButton
          label={googleLoading ? 'Memproses Google...' : 'Google'}
          onClick={() => {
            if (googleLoading) return
            setGoogleLoading(true)
            const pendingPath = extractPendingPostLoginPath(location.state)
            if (pendingPath) {
              savePendingPostLoginPath(pendingPath)
            }
            window.location.replace(`${oauthBaseUrl}/api/auth/google`)
          }}
          icon={(
            <svg width="18" height="18" viewBox="0 0 24 24">
              <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
              <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
              <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" fill="#FBBC05" />
              <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
            </svg>
          )}
        />
      </div>

      <div className="my-6 flex items-center gap-3">
        <div className="h-px flex-1 bg-surface-200" />
        <span className="text-[11px] font-bold uppercase tracking-[0.24em] text-ink-500">atau</span>
        <div className="h-px flex-1 bg-surface-200" />
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        <Field label="Nama Lengkap" icon={User}>
          <Input
            value={form.name}
            onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
            placeholder="Nama kamu"
            className="pl-11 pr-4"
            required
          />
        </Field>

        <Field label="Email" icon={Mail}>
          <Input
            type="email"
            value={form.email}
            onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))}
            placeholder="email@kamu.com"
            className="pl-11 pr-4"
            required
          />
        </Field>

        <Field label="Password" icon={Lock} helper="Gunakan minimal 8 karakter agar akunmu lebih aman.">
          <Input
            type={showPassword ? 'text' : 'password'}
            value={form.password}
            onChange={(event) => setForm((current) => ({ ...current, password: event.target.value }))}
            placeholder="Minimal 8 karakter"
            className="pl-11 pr-12"
            minLength={8}
            required
          />
          <button
            type="button"
            onClick={() => setShowPassword((value) => !value)}
            className="absolute right-4 top-1/2 -translate-y-1/2 text-ink-500 transition hover:text-brand-600"
          >
            {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </Field>

        <div className="rounded-[1.5rem] border border-surface-200 bg-[linear-gradient(180deg,#ffffff_0%,#fcf8f7_100%)] p-4">
              <p className="text-sm font-bold text-ink-900">Kekuatan password</p>
          <p className="mt-1 text-sm text-ink-600">{STRENGTH_META[strength].label}</p>
          <div className="mt-4 grid grid-cols-4 gap-2">
            {[1, 2, 3, 4].map((value) => (
              <div
                key={value}
                className={`h-2 rounded-full ${value <= strength ? STRENGTH_META[strength].color : 'bg-surface-200'}`}
              />
            ))}
          </div>
        </div>

        <Field
          label="Konfirmasi Password"
          icon={Lock}
          helper={form.password_confirmation ? (passwordMatch ? 'Password sudah sama.' : 'Password masih belum sama.') : ''}
        >
          <Input
            type={showConfirmPassword ? 'text' : 'password'}
            value={form.password_confirmation}
            onChange={(event) => setForm((current) => ({ ...current, password_confirmation: event.target.value }))}
            placeholder="Ulangi password"
            className="pl-11 pr-12"
            required
          />
          <div className="absolute right-4 top-1/2 flex -translate-y-1/2 items-center gap-2">
            {passwordMatch && <CheckCircle2 size={18} className="text-emerald-500" />}
            <button
              type="button"
              onClick={() => setShowConfirmPassword((value) => !value)}
              className="text-ink-500 transition hover:text-brand-600"
            >
              {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </Field>

        <div className="rounded-[1.5rem] border border-surface-200 bg-white p-4">
          <label className="flex items-start gap-3">
            <input
              type="checkbox"
              checked={agreeTerms}
              onChange={(event) => setAgreeTerms(event.target.checked)}
              className="mt-1 h-4 w-4 rounded border-brand-300 text-brand-500 focus:ring-brand-300"
            />
            <span className="text-sm leading-7 text-ink-600">
              Saya setuju dengan <span className="font-semibold text-brand-600">Syarat & Ketentuan</span> dan
              <span className="font-semibold text-brand-600"> Kebijakan Privasi</span> Glossy Beauty.
            </span>
          </label>
        </div>

        <div className="rounded-[1.5rem] border border-surface-200 bg-[linear-gradient(180deg,#ffffff_0%,#fcf8f7_100%)] p-4">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-9 w-9 items-center justify-center rounded-full bg-surface-100 text-brand-600">
              <ShieldCheck size={18} />
            </div>
            <div>
                <p className="text-sm font-bold text-ink-900">Akun aktif setelah OTP</p>
                <p className="mt-1 text-sm leading-6 text-ink-600">
                  Setelah daftar berhasil, kami kirim OTP ke email kamu supaya akunmu benar-benar aman sebelum dipakai.
                </p>
            </div>
          </div>
        </div>

        <Button type="submit" size="lg" className="w-full" disabled={loading} iconRight={<ArrowRight size={16} />}>
          {loading ? 'Membuat akun...' : 'Buat akun'}
        </Button>
      </form>
    </AuthShell>
  )
}
