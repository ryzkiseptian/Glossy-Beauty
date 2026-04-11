// FILE: src/pages/RegisterPage.jsx
// Glamora Beauty — Register Page
// Shares the same THEMES & animation system as LoginPage

import { useState, useRef, useEffect, useCallback } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuthStore } from '../store/authStore'
import { register } from '../api/auth'
import toast from 'react-hot-toast'
import { Eye, EyeOff, User, Mail, Lock, CheckCircle, Sparkles } from 'lucide-react'

// ── Shared Theme Definitions ──────────────────────────────────
// (identical to LoginPage — extract to src/themes/glamora.js if desired)
const THEMES = {
  light: {
    name: 'Rose',
    swatch: 'linear-gradient(135deg,#FF6B9D,#E91E8C)',
    bg: 'linear-gradient(135deg,#FFF0F5 0%,#FFE4EF 30%,#FDF0FA 60%,#FFF8FB 100%)',
    bgSize: '400% 400%',
    cardBg: 'rgba(255,255,255,0.74)',
    cardBorder: 'rgba(255,255,255,0.90)',
    cardShadow: '0 24px 64px rgba(233,30,140,0.14), 0 4px 16px rgba(233,30,140,0.06)',
    inputBg: 'rgba(255,255,255,0.85)',
    inputBorder: '#FFD6E8',
    inputFocus: '#FF6B9D',
    inputFocusShadow: 'rgba(255,107,157,0.18)',
    labelColor: '#2D1B35',
    textMuted: '#8B7B8B',
    textDark: '#2D1B35',
    btnGradient: 'linear-gradient(135deg,#FF6B9D,#E91E8C)',
    btnShadow: 'rgba(233,30,140,0.40)',
    btnDisabled: '#FFB3D1',
    dividerColor: '#FFE4EF',
    dividerText: '#8B7B8B',
    linkColor: '#E91E8C',
    orbA: 'rgba(255,182,215,0.55)',
    orbB: 'rgba(255,220,235,0.40)',
    orbC: 'rgba(235,210,255,0.35)',
    floatBorder: 'rgba(233,30,140,0.08)',
    logoRing: 'linear-gradient(135deg,#FF6B9D,#E91E8C)',
    strengthColors: ['#FF4444','#FF8C00','#FFD700','#4CAF50'],
    panelBg: 'linear-gradient(160deg,#2D1B35 0%,#4A0E3A 50%,#6B1254 100%)',
    featureBg: 'rgba(255,255,255,0.10)',
  },
  dark: {
    name: 'Noir',
    swatch: 'linear-gradient(135deg,#2D1B35,#0D0D1A)',
    bg: 'linear-gradient(135deg,#0D0A12 0%,#1A1020 30%,#0F0D18 60%,#14101C 100%)',
    bgSize: '400% 400%',
    cardBg: 'rgba(22,14,32,0.84)',
    cardBorder: 'rgba(255,255,255,0.06)',
    cardShadow: '0 24px 64px rgba(0,0,0,0.5), 0 4px 16px rgba(233,30,140,0.06)',
    inputBg: 'rgba(35,22,48,0.85)',
    inputBorder: 'rgba(255,107,157,0.20)',
    inputFocus: '#FF6B9D',
    inputFocusShadow: 'rgba(255,107,157,0.15)',
    labelColor: '#F0D8E8',
    textMuted: '#7A6080',
    textDark: '#F0D8E8',
    btnGradient: 'linear-gradient(135deg,#C8447A,#9B1060)',
    btnShadow: 'rgba(200,68,122,0.45)',
    btnDisabled: '#5A2840',
    dividerColor: 'rgba(255,107,157,0.12)',
    dividerText: '#5A4060',
    linkColor: '#FF6B9D',
    orbA: 'rgba(140,40,100,0.30)',
    orbB: 'rgba(80,20,120,0.25)',
    orbC: 'rgba(40,10,70,0.30)',
    floatBorder: 'rgba(255,107,157,0.05)',
    logoRing: 'linear-gradient(135deg,#C8447A,#9B1060)',
    strengthColors: ['#FF6B6B','#FFA500','#FFD700','#69C06E'],
    panelBg: 'linear-gradient(160deg,#1A0A22 0%,#0D0A14 50%,#1E0830 100%)',
    featureBg: 'rgba(255,255,255,0.06)',
  },
  pastel: {
    name: 'Pastel',
    swatch: 'linear-gradient(135deg,#B8D4F0,#C8A8E0)',
    bg: 'linear-gradient(135deg,#EEF4FF 0%,#F5EEFF 30%,#EEF8F4 60%,#FEF4F9 100%)',
    bgSize: '400% 400%',
    cardBg: 'rgba(240,245,255,0.74)',
    cardBorder: 'rgba(220,230,255,0.85)',
    cardShadow: '0 24px 64px rgba(120,136,200,0.16), 0 4px 16px rgba(120,136,200,0.08)',
    inputBg: 'rgba(240,244,255,0.85)',
    inputBorder: '#C0D0F0',
    inputFocus: '#7888C8',
    inputFocusShadow: 'rgba(120,136,200,0.20)',
    labelColor: '#202848',
    textMuted: '#7080A8',
    textDark: '#202848',
    btnGradient: 'linear-gradient(135deg,#8090D0,#6070B8)',
    btnShadow: 'rgba(96,112,184,0.40)',
    btnDisabled: '#B0C0E8',
    dividerColor: '#D0DCFF',
    dividerText: '#8090A8',
    linkColor: '#6070B8',
    orbA: 'rgba(180,210,255,0.50)',
    orbB: 'rgba(210,180,255,0.40)',
    orbC: 'rgba(180,240,225,0.35)',
    floatBorder: 'rgba(120,136,200,0.08)',
    logoRing: 'linear-gradient(135deg,#8090D0,#6070B8)',
    strengthColors: ['#FF6B6B','#FFA500','#6BC4E0','#6070B8'],
    panelBg: 'linear-gradient(160deg,#6070B8 0%,#8090D0 50%,#A080C8 100%)',
    featureBg: 'rgba(255,255,255,0.15)',
  },
  nude: {
    name: 'Nude',
    swatch: 'linear-gradient(135deg,#C8A880,#A07840)',
    bg: 'linear-gradient(135deg,#FDF6EF 0%,#F7EDE0 30%,#FAF3EA 60%,#F2E8DA 100%)',
    bgSize: '400% 400%',
    cardBg: 'rgba(255,250,244,0.74)',
    cardBorder: 'rgba(255,245,235,0.90)',
    cardShadow: '0 24px 64px rgba(180,140,100,0.14), 0 4px 16px rgba(180,140,100,0.06)',
    inputBg: 'rgba(255,248,240,0.85)',
    inputBorder: '#E8D4B8',
    inputFocus: '#B89060',
    inputFocusShadow: 'rgba(184,144,96,0.20)',
    labelColor: '#3A2C1C',
    textMuted: '#8A7060',
    textDark: '#3A2C1C',
    btnGradient: 'linear-gradient(135deg,#C4985C,#A07840)',
    btnShadow: 'rgba(196,152,92,0.42)',
    btnDisabled: '#D8C0A0',
    dividerColor: '#E8D4B8',
    dividerText: '#A88870',
    linkColor: '#C4985C',
    orbA: 'rgba(220,195,160,0.50)',
    orbB: 'rgba(210,185,150,0.40)',
    orbC: 'rgba(235,215,190,0.35)',
    floatBorder: 'rgba(180,140,100,0.08)',
    logoRing: 'linear-gradient(135deg,#C4985C,#A07840)',
    strengthColors: ['#FF6B6B','#FFA500','#D4A853','#A07840'],
    panelBg: 'linear-gradient(160deg,#3A2C1C 0%,#5A4428 50%,#7A5C38 100%)',
    featureBg: 'rgba(255,255,255,0.10)',
  },
}

const KEYFRAMES = `
@keyframes glamoraBgDrift {
  0%   { background-position: 0% 50% }
  50%  { background-position: 100% 50% }
  100% { background-position: 0% 50% }
}
@keyframes glamoraOrbFloat {
  0%,100% { transform: translateY(0px) scale(1) }
  33%     { transform: translateY(-18px) scale(1.03) }
  66%     { transform: translateY(10px) scale(0.97) }
}
@keyframes glamoraRingSpin {
  from { transform: rotate(0deg) }
  to   { transform: rotate(360deg) }
}
@keyframes glamoraDotPulse {
  0%,100% { opacity: 0.3; transform: scale(1) }
  50%     { opacity: 0.8; transform: scale(1.5) }
}
@keyframes glamoraShimmer {
  from { left: -60% }
  to   { left: 120% }
}
@keyframes glamoraFadeUp {
  from { opacity: 0; transform: translateY(16px) }
  to   { opacity: 1; transform: translateY(0) }
}
`

// ── Password strength meter ──────────────────────────────────
function getStrength(pw) {
  if (!pw) return 0
  let s = 0
  if (pw.length >= 8)              s++
  if (/[A-Z]/.test(pw))           s++
  if (/[0-9]/.test(pw))           s++
  if (/[^A-Za-z0-9]/.test(pw))   s++
  return s
}

const STRENGTH_LABELS = ['', 'Lemah', 'Cukup', 'Kuat', 'Sangat Kuat']

export default function RegisterPage() {
  const [form, setForm]       = useState({ nama: '', email: '', password: '', password_confirmation: '' })
  const [loading, setLoading] = useState(false)
  const [showPw, setShowPw]   = useState(false)
  const [showPw2, setShowPw2] = useState(false)
  const [theme, setTheme]     = useState('light')
  const [focusField, setFocusField] = useState(null)
  const [agreeTerms, setAgreeTerms] = useState(false)
  const cardRef  = useRef(null)
  const rafRef   = useRef(null)
  const tiltRef  = useRef({ rx: 0, ry: 0, tx: 0, ty: 0 })
  const navigate = useNavigate()
  const setAuth  = useAuthStore(s => s.setAuth)
  const t        = THEMES[theme]

  const strength = getStrength(form.password)
  const pwMatch  = form.password_confirmation && form.password === form.password_confirmation

  useEffect(() => {
    const id = 'glamora-login-kf'
    if (!document.getElementById(id)) {
      const s = document.createElement('style')
      s.id = id; s.textContent = KEYFRAMES
      document.head.appendChild(s)
    }
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current) }
  }, [])

  const animateTilt = useCallback(() => {
    const r = tiltRef.current
    r.rx += (r.ty - r.rx) * 0.09
    r.ry += (r.tx - r.ry) * 0.09
    if (cardRef.current) {
      cardRef.current.style.transform =
        `perspective(1100px) rotateX(${r.rx}deg) rotateY(${r.ry}deg) scale(1.01)`
    }
    rafRef.current = requestAnimationFrame(animateTilt)
  }, [])

  useEffect(() => {
    rafRef.current = requestAnimationFrame(animateTilt)
    return () => cancelAnimationFrame(rafRef.current)
  }, [animateTilt])

  const handleMouseMove = useCallback((e) => {
    const el = cardRef.current; if (!el) return
    const rect = el.getBoundingClientRect()
    tiltRef.current.tx =  (e.clientX - rect.left - rect.width  / 2) / (rect.width  / 2) * 9
    tiltRef.current.ty = -(e.clientY - rect.top  - rect.height / 2) / (rect.height / 2) * 7
  }, [])

  const handleMouseLeave = useCallback(() => { tiltRef.current.tx = 0; tiltRef.current.ty = 0 }, [])

  const handleTouchMove = useCallback((e) => {
    const el = cardRef.current; if (!el || !e.touches[0]) return
    const rect = el.getBoundingClientRect()
    tiltRef.current.tx =  (e.touches[0].clientX - rect.left - rect.width  / 2) / (rect.width  / 2) * 6
    tiltRef.current.ty = -(e.touches[0].clientY - rect.top  - rect.height / 2) / (rect.height / 2) * 4
  }, [])

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (form.password !== form.password_confirmation) {
      toast.error('Password tidak cocok!'); return
    }
    if (!agreeTerms) {
      toast.error('Setujui syarat & ketentuan terlebih dahulu'); return
    }
    setLoading(true)
    try {
      const res = await register(form)
      setAuth(res.user, res.token)
      toast.success('Akun berhasil dibuat! Selamat datang di Glamora 🎀')
      navigate('/')
    } catch (err) {
      const errors = err.response?.data?.errors
      if (errors) {
        Object.values(errors).flat().forEach(msg => toast.error(msg))
      } else {
        toast.error(err.response?.data?.message || 'Registrasi gagal')
      }
    } finally { setLoading(false) }
  }

  const [narrow, setNarrow] = useState(
    typeof window !== 'undefined' && window.innerWidth < 640
  )
  useEffect(() => {
    const fn = () => setNarrow(window.innerWidth < 640)
    window.addEventListener('resize', fn)
    return () => window.removeEventListener('resize', fn)
  }, [])

  const FIELDS = [
    { key: 'nama',  label: 'Nama Lengkap', type: 'text',  ph: 'Nama kamu', icon: User },
    { key: 'email', label: 'Email',         type: 'email', ph: 'email@kamu.com', icon: Mail },
  ]

  const inputStyle = (field) => ({
    width: '100%',
    padding: `13px 16px 13px 42px`,
    borderRadius: 12, fontSize: 14,
    border: `2px solid ${focusField === field ? t.inputFocus : t.inputBorder}`,
    background: t.inputBg, color: t.textDark,
    fontFamily: "'DM Sans', sans-serif", outline: 'none',
    transition: 'border-color 0.2s, box-shadow 0.2s',
    boxSizing: 'border-box',
    boxShadow: focusField === field ? `0 0 0 4px ${t.inputFocusShadow}` : 'none',
  })

  return (
    <div
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleMouseLeave}
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
        overflow: 'hidden',
        padding: '24px 16px',
        background: t.bg,
        backgroundSize: t.bgSize,
        animation: 'glamoraBgDrift 14s ease infinite',
      }}
    >
      {/* Orbs */}
      {[
        { sz: '360px', top: '-80px', left: '-80px', color: t.orbA, d: 0,   dur: 10 },
        { sz: '260px', bottom: '-60px', right: '-60px', color: t.orbB, d: 3, dur: 12 },
        { sz: '190px', top: '38%', right: '5%', color: t.orbC, d: 1.5, dur: 8 },
      ].map((o, i) => (
        <div key={i} style={{
          position: 'absolute', width: o.sz, height: o.sz, borderRadius: '50%',
          background: o.color, filter: 'blur(60px)',
          top: o.top, left: o.left, right: o.right, bottom: o.bottom,
          animation: `glamoraOrbFloat ${o.dur}s ease-in-out ${o.d}s infinite`,
          pointerEvents: 'none',
        }} />
      ))}

      {/* Rings */}
      {[
        { sz: '440px', top: '-100px', right: '-100px', rev: false },
        { sz: '300px', bottom: '-70px', left: '-70px', rev: true },
      ].map((r, i) => (
        <div key={i} style={{
          position: 'absolute', width: r.sz, height: r.sz, borderRadius: '50%',
          border: `1px solid ${t.floatBorder}`,
          top: r.top, right: r.right, bottom: r.bottom, left: r.left,
          animation: `glamoraRingSpin ${r.rev ? '18s' : '26s'} linear 0s infinite ${r.rev ? 'reverse' : 'normal'}`,
          pointerEvents: 'none',
        }} />
      ))}

      {/* Theme switcher */}
      <div style={{ position: 'absolute', top: 20, right: 20, zIndex: 30, display: 'flex', gap: 8 }}>
        {Object.entries(THEMES).map(([key, th]) => (
          <button key={key} onClick={() => setTheme(key)} title={th.name} style={{
            width: 22, height: 22, borderRadius: '50%', border: 'none',
            background: th.swatch, cursor: 'pointer',
            outline: theme === key ? `3px solid ${t.inputFocus}` : '3px solid transparent',
            outlineOffset: 2,
            transform: theme === key ? 'scale(1.25)' : 'scale(1)',
            transition: 'transform 0.2s, outline-color 0.2s',
            boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
          }} />
        ))}
      </div>

      {/* Card */}
      <div
        ref={cardRef}
        style={{
          width: '100%', maxWidth: 500,
          borderRadius: 28,
          background: t.cardBg,
          backdropFilter: 'blur(22px)',
          WebkitBackdropFilter: 'blur(22px)',
          border: `1px solid ${t.cardBorder}`,
          boxShadow: t.cardShadow,
          padding: narrow ? '32px 24px' : '48px 44px',
          willChange: 'transform',
          transformStyle: 'preserve-3d',
          animation: 'glamoraFadeUp 0.5s ease both',
          position: 'relative',
          zIndex: 10,
          overflow: 'hidden',
        }}
      >
        {/* Card shimmer */}
        <div style={{
          position: 'absolute', top: 0, left: '-60%',
          width: '50%', height: '100%',
          background: 'linear-gradient(90deg,transparent,rgba(255,255,255,0.06),transparent)',
          transform: 'skewX(-18deg)',
          animation: 'glamoraShimmer 8s ease-in-out 2s infinite',
          pointerEvents: 'none',
        }} />

        {/* Logo */}
        <Link to="/" style={{ textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 10, marginBottom: 28 }}>
          <div style={{
            width: 38, height: 38, borderRadius: '50%',
            background: t.logoRing,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            boxShadow: `0 4px 14px ${t.btnShadow}`,
          }}>
            <Sparkles size={16} color="white" />
          </div>
          <div>
            <p style={{ fontFamily: "'Playfair Display', serif", fontWeight: 700, fontSize: 17, color: t.textDark, lineHeight: 1 }}>GLAMORA</p>
            <p style={{ fontSize: 8, color: t.inputFocus, letterSpacing: '2px', fontWeight: 600, textTransform: 'uppercase' }}>BEAUTY STORE</p>
          </div>
        </Link>

        {/* Heading */}
        <div style={{ marginBottom: 26 }}>
          <p style={{ fontSize: 11, letterSpacing: '2.5px', textTransform: 'uppercase', color: t.textMuted, fontFamily: "'DM Sans', sans-serif", fontWeight: 500, marginBottom: 5 }}>
            Bergabung sekarang
          </p>
          <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: narrow ? 22 : 26, fontWeight: 400, color: t.textDark, lineHeight: 1.25 }}>
            Buat akun <em>Glamora</em> kamu
          </h2>
        </div>

        <form onSubmit={handleSubmit}>
          {/* Nama & Email */}
          {FIELDS.map(({ key, label, type, ph, icon: Icon }) => (
            <div key={key} style={{ marginBottom: 16 }}>
              <label style={{
                display: 'block', fontSize: 11, fontWeight: 600, color: t.labelColor,
                marginBottom: 7, letterSpacing: '1px', textTransform: 'uppercase',
                fontFamily: "'DM Sans', sans-serif",
              }}>{label}</label>
              <div style={{ position: 'relative' }}>
                <Icon size={15} color={focusField === key ? t.inputFocus : t.textMuted}
                  style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none', transition: 'color 0.2s' }} />
                <input
                  type={type} required
                  value={form[key]}
                  onChange={e => setForm({ ...form, [key]: e.target.value })}
                  onFocus={() => setFocusField(key)}
                  onBlur={() => setFocusField(null)}
                  placeholder={ph}
                  style={inputStyle(key)}
                />
              </div>
            </div>
          ))}

          {/* Password */}
          <div style={{ marginBottom: 8 }}>
            <label style={{
              display: 'block', fontSize: 11, fontWeight: 600, color: t.labelColor,
              marginBottom: 7, letterSpacing: '1px', textTransform: 'uppercase',
              fontFamily: "'DM Sans', sans-serif",
            }}>Password</label>
            <div style={{ position: 'relative' }}>
              <Lock size={15} color={focusField === 'pw' ? t.inputFocus : t.textMuted}
                style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none', transition: 'color 0.2s' }} />
              <input
                type={showPw ? 'text' : 'password'} required minLength={8}
                value={form.password}
                onChange={e => setForm({ ...form, password: e.target.value })}
                onFocus={() => setFocusField('pw')}
                onBlur={() => setFocusField(null)}
                placeholder="Minimal 8 karakter"
                style={{ ...inputStyle('pw'), paddingRight: 44 }}
              />
              <button type="button" onClick={() => setShowPw(!showPw)} style={{
                position: 'absolute', right: 14, top: '50%', transform: 'translateY(-50%)',
                background: 'none', border: 'none', cursor: 'pointer', padding: 0,
              }}>
                {showPw ? <EyeOff size={17} color={t.textMuted} /> : <Eye size={17} color={t.textMuted} />}
              </button>
            </div>
          </div>

          {/* Strength meter */}
          {form.password && (
            <div style={{ marginBottom: 16 }}>
              <div style={{ display: 'flex', gap: 4, marginBottom: 5 }}>
                {[1, 2, 3, 4].map(i => (
                  <div key={i} style={{
                    flex: 1, height: 3, borderRadius: 99,
                    background: i <= strength ? t.strengthColors[strength - 1] : t.dividerColor,
                    transition: 'background 0.3s',
                  }} />
                ))}
              </div>
              <p style={{ fontSize: 11, color: strength > 0 ? t.strengthColors[strength - 1] : t.textMuted, fontFamily: "'DM Sans', sans-serif" }}>
                {STRENGTH_LABELS[strength]}
              </p>
            </div>
          )}

          {/* Confirm password */}
          <div style={{ marginBottom: 18 }}>
            <label style={{
              display: 'block', fontSize: 11, fontWeight: 600, color: t.labelColor,
              marginBottom: 7, letterSpacing: '1px', textTransform: 'uppercase',
              fontFamily: "'DM Sans', sans-serif",
            }}>Konfirmasi Password</label>
            <div style={{ position: 'relative' }}>
              <Lock size={15} color={focusField === 'pw2' ? t.inputFocus : t.textMuted}
                style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none', transition: 'color 0.2s' }} />
              <input
                type={showPw2 ? 'text' : 'password'} required
                value={form.password_confirmation}
                onChange={e => setForm({ ...form, password_confirmation: e.target.value })}
                onFocus={() => setFocusField('pw2')}
                onBlur={() => setFocusField(null)}
                placeholder="Ulangi password"
                style={{
                  ...inputStyle('pw2'),
                  paddingRight: 44,
                  borderColor: form.password_confirmation
                    ? pwMatch ? '#4CAF50' : '#FF4444'
                    : focusField === 'pw2' ? t.inputFocus : t.inputBorder,
                  boxShadow: form.password_confirmation
                    ? pwMatch ? '0 0 0 4px rgba(76,175,80,0.15)' : '0 0 0 4px rgba(255,68,68,0.15)'
                    : inputStyle('pw2').boxShadow,
                }}
              />
              <div style={{ position: 'absolute', right: 14, top: '50%', transform: 'translateY(-50%)', display: 'flex', gap: 4 }}>
                {form.password_confirmation && pwMatch && (
                  <CheckCircle size={16} color="#4CAF50" />
                )}
                <button type="button" onClick={() => setShowPw2(!showPw2)} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}>
                  {showPw2 ? <EyeOff size={17} color={t.textMuted} /> : <Eye size={17} color={t.textMuted} />}
                </button>
              </div>
            </div>
          </div>

          {/* Terms checkbox */}
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, marginBottom: 22 }}>
            <div
              onClick={() => setAgreeTerms(!agreeTerms)}
              style={{
                width: 18, height: 18, borderRadius: 5, flexShrink: 0, cursor: 'pointer',
                border: `2px solid ${agreeTerms ? t.inputFocus : t.inputBorder}`,
                background: agreeTerms ? t.inputFocus : 'transparent',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                transition: 'all 0.2s', marginTop: 1,
              }}
            >
              {agreeTerms && (
                <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
                  <polyline points="1.5,5 4,7.5 8.5,2.5" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              )}
            </div>
            <p style={{ fontSize: 12, color: t.textMuted, lineHeight: 1.5, fontFamily: "'DM Sans', sans-serif" }}>
              Saya setuju dengan{' '}
              <a href="#" style={{ color: t.linkColor, fontWeight: 600, textDecoration: 'none' }}>Syarat & Ketentuan</a>
              {' '}dan{' '}
              <a href="#" style={{ color: t.linkColor, fontWeight: 600, textDecoration: 'none' }}>Kebijakan Privasi</a>
              {' '}Glamora
            </p>
          </div>

          {/* Submit */}
          <button
            type="submit"
            disabled={loading}
            style={{
              width: '100%', padding: '14px',
              background: loading ? t.btnDisabled : t.btnGradient,
              border: 'none', borderRadius: 12, color: 'white',
              fontSize: 13, fontWeight: 700, letterSpacing: '1.5px',
              textTransform: 'uppercase',
              cursor: loading ? 'not-allowed' : 'pointer',
              boxShadow: loading ? 'none' : `0 6px 22px ${t.btnShadow}`,
              transition: 'all 0.25s ease',
              fontFamily: "'DM Sans', sans-serif",
              marginBottom: 20,
            }}
            onMouseEnter={e => {
              if (!loading) {
                e.currentTarget.style.transform = 'translateY(-2px)'
                e.currentTarget.style.boxShadow = `0 10px 28px ${t.btnShadow}`
              }
            }}
            onMouseLeave={e => {
              e.currentTarget.style.transform = 'translateY(0)'
              e.currentTarget.style.boxShadow = loading ? 'none' : `0 6px 22px ${t.btnShadow}`
            }}
          >
            {loading ? 'Membuat akun...' : 'Daftar Sekarang'}
          </button>
        </form>

        {/* Divider */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
          <div style={{ flex: 1, height: 1, background: t.dividerColor }} />
          <span style={{ fontSize: 11, color: t.dividerText, letterSpacing: '1.5px', textTransform: 'uppercase', fontFamily: "'DM Sans', sans-serif" }}>atau daftar dengan</span>
          <div style={{ flex: 1, height: 1, background: t.dividerColor }} />
        </div>

        {/* Social — Google & Facebook */}
        <div style={{ display: 'flex', gap: 10, marginBottom: 22 }}>
          {[
            {
              label: 'Google', fn: () => { window.location.href = '/api/auth/google' },
              icon: (
                <svg width="17" height="17" viewBox="0 0 24 24">
                  <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                  <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                  <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" fill="#FBBC05"/>
                  <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
                </svg>
              ),
            },
            {
              label: 'Facebook', fn: () => { window.location.href = '/api/auth/facebook' },
              icon: (
                <svg width="17" height="17" viewBox="0 0 24 24">
                  <rect width="24" height="24" rx="5" fill="#1877F2"/>
                  <path d="M16.5 8H14c-.3 0-.5.2-.5.5V10h3l-.5 3H13.5v8H10.5v-8H9V10h1.5V8.5C10.5 6.6 11.9 5 14 5h2.5v3z" fill="white"/>
                </svg>
              ),
            },
          ].map(({ label, icon, fn }) => (
            <button key={label} onClick={fn} style={{
              flex: 1, padding: '11px 10px',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
              background: t.socialBg ?? 'rgba(255,255,255,0.85)',
              border: `1.5px solid ${t.socialBorder ?? t.inputBorder}`,
              borderRadius: 12,
              fontSize: 13, fontWeight: 600, color: t.textDark,
              cursor: 'pointer', transition: 'all 0.22s ease',
              fontFamily: "'DM Sans', sans-serif",
            }}
              onMouseEnter={e => {
                e.currentTarget.style.transform = 'translateY(-2px)'
                e.currentTarget.style.boxShadow = `0 5px 16px ${t.inputFocusShadow}`
                e.currentTarget.style.borderColor = t.inputFocus
              }}
              onMouseLeave={e => {
                e.currentTarget.style.transform = 'translateY(0)'
                e.currentTarget.style.boxShadow = 'none'
                e.currentTarget.style.borderColor = t.socialBorder ?? t.inputBorder
              }}
            >
              {icon} {label}
            </button>
          ))}
        </div>

        {/* Login link */}
        <p style={{ textAlign: 'center', fontSize: 13, color: t.textMuted, fontFamily: "'DM Sans', sans-serif" }}>
          Sudah punya akun?{' '}
          <Link to="/login" style={{ color: t.linkColor, fontWeight: 700, textDecoration: 'none' }}>Masuk</Link>
        </p>
      </div>
    </div>
  )
}