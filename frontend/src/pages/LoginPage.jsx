import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowRight, Eye, EyeOff, Lock, Mail, RefreshCcw, ShieldCheck } from 'lucide-react'
import toast from 'react-hot-toast'
import { useAuthStore } from '../store/authStore'
import { login, resendOtp, verifyOtp } from '../services/auth'
import { getApiOrigin } from '../config/api'
import { getPostLoginPath } from '../utils/authRedirect'
import {
  clearPendingPostLoginPath,
  extractPendingPostLoginPath,
  readPendingPostLoginPath,
  savePendingPostLoginPath,
} from '../utils/pendingAuthRedirect'
import { clearOtpSession, readOtpSession, saveOtpSession } from '../utils/otpSession'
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

export default function LoginPage() {
  const [form, setForm] = useState({ email: '', password: '' })
  const [step, setStep] = useState('login')
  const [emailOtp, setEmailOtp] = useState('')
  const [otp, setOtp] = useState('')
  const [requestToken, setRequestToken] = useState('')
  const [otpIntent, setOtpIntent] = useState('login')
  const [otpPreview, setOtpPreview] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [resendCooldown, setResendCooldown] = useState(0)
  const [loading, setLoading] = useState(false)
  const [googleLoading, setGoogleLoading] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const setSession = useAuthStore((state) => state.setSession)
  const hydrated = useAuthStore((state) => state.hydrated)
  const user = useAuthStore((state) => state.user)

  const oauthBaseUrl = getApiOrigin()
  const isOtpStep = step === 'otp'
  const nextPath = useMemo(() => {
    return extractPendingPostLoginPath(location.state) || readPendingPostLoginPath()
  }, [location.state])

  useEffect(() => {
    if (!hydrated || !user) return

    clearPendingPostLoginPath()
    navigate(nextPath || getPostLoginPath(user), { replace: true })
  }, [hydrated, user, navigate, nextPath])

  useEffect(() => {
    const pendingPath = extractPendingPostLoginPath(location.state)

    if (pendingPath) {
      savePendingPostLoginPath(pendingPath)
    }
  }, [location.state])

  useEffect(() => {
    const stepParam = searchParams.get('step')
    const emailParam = searchParams.get('email')
    const errorParam = searchParams.get('error')
    const requestTokenParam = searchParams.get('request_token')
    const otpPreviewParam = searchParams.get('otp_preview')
    const intentParam = searchParams.get('intent') || 'login'
    const retryAfter = Number(searchParams.get('retry_after') || 0)

    if (errorParam === 'google_login_failed') toast.error('Login Google belum berhasil.')
    if (errorParam === 'google_invalid_grant') {
      toast.error('Google login gagal karena kode callback tidak valid atau redirect URI tidak cocok.')
    }
    if (errorParam === 'google_invalid_client') {
      toast.error('Konfigurasi Google client di backend belum valid.')
    }
    if (errorParam === 'google_redirect_mismatch') {
      toast.error('Redirect URI Google belum cocok dengan konfigurasi OAuth.')
    }
    if (errorParam === 'google_access_denied') {
      toast.error('Login Google dibatalkan sebelum selesai.')
    }
    if (errorParam === 'fetch_user_failed') toast.error('Data akun belum bisa diambil')
    if (errorParam === 'no_token') toast.error('Sesi login belum ditemukan')

    if ((stepParam === 'otp' || stepParam === 'otp_required') && emailParam && requestTokenParam) {
      setEmailOtp(emailParam)
      setOtp('')
      setRequestToken(requestTokenParam)
      setOtpIntent(intentParam)
      setOtpPreview(otpPreviewParam || '')
      setStep('otp')
      setResendCooldown(retryAfter || 60)
      saveOtpSession({
        email: emailParam,
        requestToken: requestTokenParam,
        intent: intentParam,
        otpPreview: otpPreviewParam || '',
        resendCooldown: retryAfter || 60,
      })

      if (errorParam === 'otp_cooldown') {
        toast.error(`Kode OTP masih ditahan. Coba lagi dalam ${retryAfter || 60} detik`)
      }

      if (intentParam === 'register' && errorParam !== 'otp_cooldown') {
        toast.success('Akun berhasil dibuat. Verifikasi OTP untuk mulai masuk.')
      }

      navigate('/login', { replace: true, state: location.state })
    } else if ((stepParam === 'otp' || stepParam === 'otp_required') && emailParam && !requestTokenParam) {
      resetOtpStep()
      toast.error('Sesi OTP tidak valid. Silakan ulangi login atau daftar.')
      navigate('/login', { replace: true, state: location.state })
    } else if (step === 'login') {
      const storedOtpSession = readOtpSession()

      if (storedOtpSession) {
        openOtpStep(
          storedOtpSession.email,
          storedOtpSession.resendCooldown,
          storedOtpSession.requestToken,
          storedOtpSession.intent,
          storedOtpSession.otpPreview
        )
      }
    }
  }, [searchParams, navigate, location.state, step])

  useEffect(() => {
    if (step !== 'otp' || resendCooldown <= 0) return

    const timer = window.setInterval(() => {
      setResendCooldown((current) => (current > 1 ? current - 1 : 0))
    }, 1000)

    return () => window.clearInterval(timer)
  }, [step, resendCooldown])

  const resetOtpStep = () => {
    setEmailOtp('')
    setStep('login')
    setOtp('')
    setRequestToken('')
    setOtpIntent('login')
    setOtpPreview('')
    setResendCooldown(0)
    clearOtpSession()
  }

  const hasValidOtpTransition = (payload) =>
    Boolean(payload?.email && typeof payload?.request_token === 'string' && payload.request_token.trim())

  const openOtpStep = (email, cooldown = 60, tokenValue = '', intent = 'login', preview = '') => {
    setEmailOtp(email)
    setOtp('')
    setRequestToken(tokenValue)
    setOtpIntent(intent)
    setOtpPreview(preview)
    setStep('otp')
    const normalizedCooldown = Math.max(0, Number(cooldown) || 0)
    setResendCooldown(normalizedCooldown)
    saveOtpSession({
      email,
      requestToken: tokenValue,
      intent,
      otpPreview: preview,
      resendCooldown: normalizedCooldown,
    })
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
        if (!hasValidOtpTransition(response)) {
          throw new Error('OTP_SESSION_INVALID')
        }

        openOtpStep(
          response.email || form.email.trim(),
          response.retry_after || 60,
          response.request_token || '',
          response.intent || 'login',
          response.otp_preview || ''
        )
        toast.success('Kode OTP sudah dikirim ke email kamu.')
        return
      }

      if (response.user) {
        const didLogin = setSession(response.user)

      if (!didLogin) {
        throw new Error('TOKEN_LOGIN_INVALID')
      }

      clearOtpSession()
      clearPendingPostLoginPath()
      toast.success(`Selamat datang, ${response.user.name || response.user.nama || 'Glossy Member'}`)
      navigate(nextPath || getPostLoginPath(response.user), { replace: true })
      return
      }

      throw new Error('LOGIN_FLOW_INVALID')
    } catch (error) {
      const data = error.response?.data

      if (data?.step === 'otp_required' && hasValidOtpTransition(data)) {
        openOtpStep(
          data.email,
          data.retry_after || 60,
          data.request_token || '',
          data.intent || 'login',
          data.otp_preview || ''
        )
      }

      toast.error(
        error.message === 'LOGIN_FLOW_INVALID'
          ? 'Login belum selesai sempurna. Coba lagi.'
          : error.message === 'TOKEN_LOGIN_INVALID'
            ? 'Login sudah masuk, tapi sesi belum aktif. Coba lagi.'
            : error.message === 'OTP_SESSION_INVALID'
              ? 'OTP terkirim, tapi sesi verifikasinya belum lengkap. Coba login lagi.'
            : data?.message || 'Belum bisa masuk ke akun kamu.'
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
        request_token: requestToken,
      })
      const data = normalizeAuthPayload(rawResponse)
      const didLogin = setSession(data.user)

      if (!didLogin) {
        throw new Error('TOKEN_OTP_INVALID')
      }

      clearOtpSession()
      clearPendingPostLoginPath()
      toast.success('OTP benar. Kamu sudah masuk.')
      navigate(nextPath || getPostLoginPath(data.user), { replace: true })
    } catch (error) {
      if (error.response?.status === 410) {
        setResendCooldown(0)
      }

      if (error.response?.status === 419) {
        resetOtpStep()
      }

      toast.error(
        error.message === 'TOKEN_OTP_INVALID'
          ? 'Kode OTP benar, tapi sesi belum aktif. Coba lagi.'
          : error.response?.data?.message || 'Kode OTP salah atau masa berlakunya sudah habis.'
      )
    } finally {
      setLoading(false)
    }
  }

  const handleResendOtp = async () => {
    if (!emailOtp || !requestToken || resendCooldown > 0) return

    setLoading(true)

    try {
      const data = await resendOtp({
        email: emailOtp.trim(),
        request_token: requestToken,
      })
      openOtpStep(
        data.email || emailOtp,
        data.retry_after || 60,
        data.request_token || requestToken,
        data.intent || otpIntent,
        data.otp_preview || ''
      )
      toast.success(data.message || 'Kode OTP berhasil dikirim ulang.')
    } catch (error) {
      const data = error.response?.data

      if (error.response?.status === 419) {
        resetOtpStep()
      }

      if (data?.step === 'otp_required' && hasValidOtpTransition(data)) {
        openOtpStep(
          data.email,
          data.retry_after || 60,
          data.request_token || requestToken,
          data.intent || otpIntent,
          data.otp_preview || ''
        )
      }

      toast.error(data?.message || 'Belum bisa kirim ulang kode OTP.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthShell
      eyebrow={isOtpStep ? 'Verifikasi' : 'Login'}
      title={isOtpStep ? 'Verifikasi kode OTP' : 'Masuk ke akunmu'}
      description={isOtpStep ? 'Masukkan kode OTP untuk melanjutkan ke akun dan pesananmu.' : 'Lanjut ke keranjang, cek pesanan, dan checkout tanpa mulai dari awal.'}
      sideTitle={isOtpStep ? 'Verifikasi singkat untuk akses yang tetap aman.' : 'Masuk untuk melanjutkan pilihanmu.'}
      sideDescription={isOtpStep ? 'Selesaikan verifikasi untuk membuka akun, pesanan, dan checkout dengan aman.' : 'Keranjang, pesanan, dan detail akunmu tetap tersimpan saat kamu kembali.'}
      sideImage={isOtpStep ? '/images/Auth/otp-banner.jpg' : '/images/Auth/login-banner.jpg'}
      sideImagePosition={isOtpStep ? 'center 14%' : 'center 30%'}
      sideImagePositionMobile={isOtpStep ? 'center 12%' : 'center 24%'}
      sideImagePositionDesktop={isOtpStep ? 'center 10%' : '46% center'}
      sideOverlayClass={isOtpStep
        ? 'bg-[linear-gradient(155deg,rgba(34,29,31,0.62)_0%,rgba(88,80,84,0.34)_48%,rgba(226,212,205,0.18)_100%)]'
        : 'bg-[linear-gradient(155deg,rgba(28,22,25,0.68)_0%,rgba(79,58,63,0.42)_50%,rgba(214,183,170,0.2)_100%)]'}
      footer={(
        <p className="text-sm text-ink-600">
          Belum punya akun?{' '}
          <Link to="/register" state={location.state} className="font-semibold text-brand-600 transition hover:text-brand-700">
            Buat akun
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
            if (nextPath) {
              savePendingPostLoginPath(nextPath)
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

          <Field label="Password" icon={Lock} helper="Kalau akunmu memakai OTP, kamu langsung lanjut ke verifikasi setelah ini.">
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
                  Kalau dibutuhkan, kamu langsung lanjut ke verifikasi OTP tanpa pindah alur.
                </p>
              </div>
            </div>
          </div>

          <Button type="submit" size="lg" className="w-full" disabled={loading} iconRight={<ArrowRight size={16} />}>
            {loading ? 'Memproses...' : 'Masuk'}
          </Button>
        </form>
      ) : (
        <form onSubmit={handleVerifyOtp} className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="primary">
              {otpIntent === 'register' ? 'Aktivasi Akun' : 'Verifikasi OTP'}
            </Badge>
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
            <p className="text-sm font-semibold text-ink-900">Belum menerima kode?</p>
            <p className="mt-1 text-sm leading-6 text-ink-600">
              {resendCooldown > 0
                ? `Kamu bisa kirim ulang kode dalam ${resendCooldown} detik.`
                  : 'Kode berlaku 5 menit. Kalau waktunya sudah lewat atau email belum masuk, kirim ulang OTP baru.'}
            </p>
            {otpPreview && (
              <p className="mt-3 rounded-xl border border-dashed border-brand-200 bg-brand-50 px-3 py-2 text-sm font-semibold text-brand-700">
                Debug lokal OTP terbaru: <span className="tracking-[0.2em]">{otpPreview}</span>
              </p>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Button type="submit" size="lg" disabled={loading || otp.length !== 6}>
              {loading ? 'Memverifikasi...' : 'Verifikasi & masuk'}
            </Button>
            <Button
              type="button"
              size="lg"
              variant="secondary"
              disabled={loading || resendCooldown > 0 || !requestToken}
              onClick={handleResendOtp}
              iconLeft={<RefreshCcw size={16} />}
            >
              {resendCooldown > 0 ? `Kirim ulang (${resendCooldown}s)` : 'Kirim ulang kode'}
            </Button>
          </div>

          <button
            type="button"
            onClick={() => {
              resetOtpStep()
            }}
            className="text-sm font-semibold text-brand-600 transition hover:text-brand-700"
          >
            Kembali ke login
          </button>
        </form>
      )}
    </AuthShell>
  )
}
