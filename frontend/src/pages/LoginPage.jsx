import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowRight, Eye, EyeOff, Lock, Mail, RefreshCcw, ShieldCheck } from 'lucide-react'
import toast from 'react-hot-toast'
import { useAuthStore } from '../store/authStore'
import { login, resendOtp, verifyOtp } from '../services/auth'
import { getPostLoginPath } from '../utils/authRedirect'
import AuthShell from '../components/ui/AuthShell'
import Button from '../components/ui/Button'
import Input from '../components/ui/Input'
import Badge from '../components/ui/Badge'

const normalizeAuthPayload = (payload) => {
  if (typeof payload === 'string') {
    try {
      return JSON.parse(payload)
    } catch {
      return {}
    }
  }

  if (payload && typeof payload === 'object' && payload.data && typeof payload.data === 'object') {
    return payload.data
  }

  return payload ?? {}
}

function getOAuthBaseUrl() {
  const envBase = import.meta.env.VITE_API_URL || 'https://api.glossybeauty.site/api'
  return envBase.replace(/\/api\/?$/, '')
}

function SocialButton({ onClick, icon, label }) {
  return (
    <button
      type="button"
      onClick={onClick}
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

export default function LoginPage() {
  const [form, setForm] = useState({ email: '', password: '' })
  const [step, setStep] = useState('login')
  const [emailOtp, setEmailOtp] = useState('')
  const [otp, setOtp] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [resendCooldown, setResendCooldown] = useState(0)
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const setAuth = useAuthStore((state) => state.setAuth)

  const oauthBaseUrl = useMemo(() => getOAuthBaseUrl(), [])

  useEffect(() => {
    const stepParam = searchParams.get('step')
    const emailParam = searchParams.get('email')
    const errorParam = searchParams.get('error')
    const retryAfter = Number(searchParams.get('retry_after') || 0)

    if (errorParam === 'google_login_failed') toast.error('Login Google belum berhasil')
    if (errorParam === 'fetch_user_failed') toast.error('Data akun belum bisa diambil')
    if (errorParam === 'no_token') toast.error('Sesi login belum ditemukan')

    if (stepParam === 'otp' && emailParam) {
      setEmailOtp(emailParam)
      setOtp('')
      setStep('otp')
      setResendCooldown(retryAfter || 60)

      if (errorParam === 'otp_cooldown') {
        toast.error(`Kode OTP masih ditahan. Coba lagi dalam ${retryAfter || 60} detik`)
      }
    }
  }, [searchParams])

  useEffect(() => {
    if (step !== 'otp' || resendCooldown <= 0) return

    const timer = window.setInterval(() => {
      setResendCooldown((current) => (current > 1 ? current - 1 : 0))
    }, 1000)

    return () => window.clearInterval(timer)
  }, [step, resendCooldown])

  const openOtpStep = (email, cooldown = 60) => {
    setEmailOtp(email)
    setOtp('')
    setStep('otp')
    setResendCooldown(Math.max(0, Number(cooldown) || 0))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setLoading(true)

    try {
      const rawResponse = await login({
        ...form,
        email: form.email.trim(),
      })

      const response = normalizeAuthPayload(rawResponse)

      if (response.step === 'otp_required') {
        openOtpStep(response.email || form.email.trim(), 60)
        toast.success('Kode OTP sudah dikirim ke emailmu')
        return
      }

      if (response.user && response.token) {
        const didLogin = setAuth(response.user, response.token)

        if (!didLogin) {
          throw new Error('TOKEN_LOGIN_INVALID')
        }

        toast.success(`Balik lagi, ${response.user.name || response.user.nama || 'Glossy Member'}`)
        navigate(getPostLoginPath(response.user))
        return
      }

      throw new Error('LOGIN_FLOW_INVALID')
    } catch (error) {
      const data = error.response?.data

      if (data?.step === 'otp_required' && data?.email) {
        openOtpStep(data.email, data.retry_after || 60)
      }

      toast.error(
        error.message === 'LOGIN_FLOW_INVALID'
          ? 'Proses login belum selesai sempurna. Coba lagi.'
          : error.message === 'TOKEN_LOGIN_INVALID'
            ? 'Login masuk, tapi sesi belum aktif. Coba lagi.'
            : data?.message || 'Belum bisa masuk ke akunmu'
      )
    } finally {
      setLoading(false)
    }
  }

  const handleVerifyOtp = async (event) => {
    event.preventDefault()
    setLoading(true)

    try {
      const rawResponse = await verifyOtp({
        email: emailOtp.trim(),
        code: otp.trim(),
      })
      const data = normalizeAuthPayload(rawResponse)
      const didLogin = setAuth(data.user, data.token)

      if (!didLogin) {
        throw new Error('TOKEN_OTP_INVALID')
      }

      toast.success('OTP benar, kamu sudah masuk')
      navigate(getPostLoginPath(data.user))
    } catch (error) {
      toast.error(
        error.message === 'TOKEN_OTP_INVALID'
          ? 'Kode OTP benar, tapi sesi belum aktif. Coba lagi.'
          : error.response?.data?.message || 'Kode OTP salah atau sudah lewat masa berlaku'
      )
    } finally {
      setLoading(false)
    }
  }

  const handleResendOtp = async () => {
    if (!emailOtp || resendCooldown > 0) return

    setLoading(true)

    try {
      const data = await resendOtp({ email: emailOtp.trim() })
      openOtpStep(data.email || emailOtp, 60)
      toast.success(data.message || 'Kode OTP dikirim ulang')
    } catch (error) {
      const data = error.response?.data

      if (data?.step === 'otp_required' && data?.email) {
        openOtpStep(data.email, data.retry_after || 60)
      }

      toast.error(data?.message || 'Belum bisa kirim ulang kode OTP')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthShell
      eyebrow="Balik lagi"
      title="Masuk biar checkout favoritmu nggak ketahan."
      description="Lanjut ke keranjang, cek pesanan, dan belanja lagi tanpa mulai dari awal."
      sideTitle="Masuk, pilih lagi, lanjut checkout."
      sideDescription="Akunmu bikin semua pilihan tetap kebaca, jadi kamu bisa balik belanja tanpa ribet."
      footer={(
        <p className="text-sm text-ink-600">
          Belum punya akun?{' '}
          <Link to="/register" className="font-semibold text-brand-600 transition hover:text-brand-700">
            Bikin akun
          </Link>
        </p>
      )}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <SocialButton
          label="Google"
          onClick={() => {
            window.location.href = `${oauthBaseUrl}/api/auth/google`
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
        <SocialButton
          label="Facebook"
          onClick={() => {
            window.location.href = `${oauthBaseUrl}/api/auth/facebook`
          }}
          icon={(
            <svg width="18" height="18" viewBox="0 0 24 24">
              <rect width="24" height="24" rx="5" fill="#1877F2" />
              <path d="M16.5 8H14c-.3 0-.5.2-.5.5V10h3l-.5 3H13.5v8H10.5v-8H9V10h1.5V8.5C10.5 6.6 11.9 5 14 5h2.5v3z" fill="white" />
            </svg>
          )}
        />
      </div>

      <div className="my-6 flex items-center gap-3">
        <div className="h-px flex-1 bg-surface-200" />
        <span className="text-[11px] font-bold uppercase tracking-[0.24em] text-ink-500">atau</span>
        <div className="h-px flex-1 bg-surface-200" />
      </div>

      {step === 'login' ? (
        <form onSubmit={handleSubmit} className="space-y-5">
          <Field label="Email" icon={Mail}>
            <Input
              type="email"
              required
              value={form.email}
              onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))}
              placeholder="email@kamu.com"
              className="pl-11 pr-4"
            />
          </Field>

          <Field label="Password" icon={Lock} helper="Kalau akunmu pakai OTP, kami lanjutkan ke verifikasi setelah ini.">
            <Input
              type={showPassword ? 'text' : 'password'}
              required
              value={form.password}
              onChange={(event) => setForm((current) => ({ ...current, password: event.target.value }))}
              placeholder="Masukkan password"
              className="pl-11 pr-12"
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
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-9 w-9 items-center justify-center rounded-full bg-surface-100 text-brand-600">
                <ShieldCheck size={18} />
              </div>
              <div>
                <p className="text-sm font-bold text-ink-900">Akunmu tetap aman</p>
                <p className="mt-1 text-sm leading-6 text-ink-600">
                  Kalau dibutuhkan, kamu langsung lanjut ke verifikasi OTP tanpa pindah flow.
                </p>
              </div>
            </div>
          </div>

          <Button type="submit" size="lg" className="w-full" disabled={loading} iconRight={<ArrowRight size={16} />}>
            {loading ? 'Memproses...' : 'Masuk & Lanjut'}
          </Button>
        </form>
      ) : (
        <form onSubmit={handleVerifyOtp} className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="primary">Verifikasi OTP</Badge>
            <Badge variant="neutral">{emailOtp}</Badge>
          </div>

          <Field label="Kode OTP" icon={Mail} helper="Masukkan 6 digit kode dari emailmu.">
            <Input
              value={otp}
              onChange={(event) => setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="6 digit OTP"
              inputMode="numeric"
              maxLength={6}
              className="pl-11 pr-4 tracking-[0.35em]"
            />
          </Field>

          <div className="rounded-[1.5rem] border border-surface-200 bg-white p-4">
            <p className="text-sm font-semibold text-ink-900">Belum dapet kodenya?</p>
            <p className="mt-1 text-sm leading-6 text-ink-600">
              {resendCooldown > 0
                ? `Kamu bisa kirim ulang kode dalam ${resendCooldown} detik.`
                : 'Kamu bisa minta kode baru kalau email sebelumnya belum masuk.'}
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Button type="submit" size="lg" disabled={loading || otp.length !== 6}>
              {loading ? 'Memverifikasi...' : 'Verifikasi & Masuk'}
            </Button>
            <Button
              type="button"
              size="lg"
              variant="secondary"
              disabled={loading || resendCooldown > 0}
              onClick={handleResendOtp}
              iconLeft={<RefreshCcw size={16} />}
            >
              {resendCooldown > 0 ? `Kirim ulang (${resendCooldown}s)` : 'Kirim Ulang Kode'}
            </Button>
          </div>

          <button
            type="button"
            onClick={() => {
              setStep('login')
              setOtp('')
              setResendCooldown(0)
            }}
            className="text-sm font-semibold text-brand-600 transition hover:text-brand-700"
          >
            Kembali ke halaman login
          </button>
        </form>
      )}
    </AuthShell>
  )
}
