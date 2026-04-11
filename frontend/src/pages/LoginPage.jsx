// FILE: src/pages/LoginPage.jsx
// Glamora Beauty — Login Page
// Features: 3D card tilt (mouse), animated gradient BG, glassmorphism,
//           4 themes (light/dark/pastel/nude), Google & Facebook OAuth,
//           fully responsive (desktop → tablet → mobile)

import { useState, useRef, useEffect, useCallback } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuthStore } from '../store/authStore'
import { login } from '../api/auth'
import toast from 'react-hot-toast'
import { Eye, EyeOff, Mail, Lock, Sparkles } from 'lucide-react'

// ── Theme Definitions ────────────────────────────────────────
const THEMES = {
  light: {
    name: 'Rose',
    swatch: 'linear-gradient(135deg,#FF6B9D,#E91E8C)',
    bg: 'linear-gradient(135deg,#FFF0F5 0%,#FFE4EF 30%,#FDF0FA 60%,#FFF8FB 100%)',
    bgSize: '400% 400%',
    panelLeft: 'linear-gradient(160deg,#2D1B35 0%,#4A0E3A 50%,#6B1254 100%)',
    cardBg: 'rgba(255,255,255,0.72)',
    cardBorder: 'rgba(255,255,255,0.9)',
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
    socialBg: 'rgba(255,255,255,0.85)',
    socialBorder: '#FFE4EF',
    socialHoverBg: '#FFF0F5',
    socialHoverBorder: '#FF6B9D',
    dividerColor: '#FFE4EF',
    dividerText: '#8B7B8B',
    linkColor: '#E91E8C',
    orbA: 'rgba(255,182,215,0.55)',
    orbB: 'rgba(255,220,235,0.40)',
    orbC: 'rgba(235,210,255,0.35)',
    floatBorder: 'rgba(233,30,140,0.08)',
    logoRing: 'linear-gradient(135deg,#FF6B9D,#E91E8C)',
    featureBg: 'rgba(255,255,255,0.10)',
  },
  dark: {
    name: 'Noir',
    swatch: 'linear-gradient(135deg,#2D1B35,#0D0D1A)',
    bg: 'linear-gradient(135deg,#0D0A12 0%,#1A1020 30%,#0F0D18 60%,#14101C 100%)',
    bgSize: '400% 400%',
    panelLeft: 'linear-gradient(160deg,#1A0A22 0%,#0D0A14 50%,#1E0830 100%)',
    cardBg: 'rgba(22,14,32,0.82)',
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
    socialBg: 'rgba(35,22,48,0.8)',
    socialBorder: 'rgba(255,107,157,0.15)',
    socialHoverBg: 'rgba(45,28,58,0.9)',
    socialHoverBorder: 'rgba(255,107,157,0.4)',
    dividerColor: 'rgba(255,107,157,0.12)',
    dividerText: '#5A4060',
    linkColor: '#FF6B9D',
    orbA: 'rgba(140,40,100,0.30)',
    orbB: 'rgba(80,20,120,0.25)',
    orbC: 'rgba(40,10,70,0.30)',
    floatBorder: 'rgba(255,107,157,0.05)',
    logoRing: 'linear-gradient(135deg,#C8447A,#9B1060)',
    featureBg: 'rgba(255,255,255,0.06)',
  },
  pastel: {
    name: 'Pastel',
    swatch: 'linear-gradient(135deg,#B8D4F0,#C8A8E0)',
    bg: 'linear-gradient(135deg,#EEF4FF 0%,#F5EEFF 30%,#EEF8F4 60%,#FEF4F9 100%)',
    bgSize: '400% 400%',
    panelLeft: 'linear-gradient(160deg,#6070B8 0%,#8090D0 50%,#A080C8 100%)',
    cardBg: 'rgba(240,245,255,0.72)',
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
    socialBg: 'rgba(240,244,255,0.85)',
    socialBorder: '#C0D0F0',
    socialHoverBg: '#E8F0FF',
    socialHoverBorder: '#8090D0',
    dividerColor: '#D0DCFF',
    dividerText: '#8090A8',
    linkColor: '#6070B8',
    orbA: 'rgba(180,210,255,0.50)',
    orbB: 'rgba(210,180,255,0.40)',
    orbC: 'rgba(180,240,225,0.35)',
    floatBorder: 'rgba(120,136,200,0.08)',
    logoRing: 'linear-gradient(135deg,#8090D0,#6070B8)',
    featureBg: 'rgba(255,255,255,0.15)',
  },
  nude: {
    name: 'Nude',
    swatch: 'linear-gradient(135deg,#C8A880,#A07840)',
    bg: 'linear-gradient(135deg,#FDF6EF 0%,#F7EDE0 30%,#FAF3EA 60%,#F2E8DA 100%)',
    bgSize: '400% 400%',
    panelLeft: 'linear-gradient(160deg,#3A2C1C 0%,#5A4428 50%,#7A5C38 100%)',
    cardBg: 'rgba(255,250,244,0.72)',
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
    socialBg: 'rgba(255,248,240,0.85)',
    socialBorder: '#E8D4B8',
    socialHoverBg: '#FFF0DC',
    socialHoverBorder: '#C4985C',
    dividerColor: '#E8D4B8',
    dividerText: '#A88870',
    linkColor: '#C4985C',
    orbA: 'rgba(220,195,160,0.50)',
    orbB: 'rgba(210,185,150,0.40)',
    orbC: 'rgba(235,215,190,0.35)',
    floatBorder: 'rgba(180,140,100,0.08)',
    logoRing: 'linear-gradient(135deg,#C4985C,#A07840)',
    featureBg: 'rgba(255,255,255,0.10)',
  },
}

// ── Floating decorative orb ──────────────────────────────────
function FloatOrb({ size, top, left, right, bottom, color, delay, duration }) {
  return (
    <div style={{
      position: 'absolute',
      width: size, height: size,
      borderRadius: '50%',
      background: color,
      filter: 'blur(60px)',
      top, left, right, bottom,
      animation: `glamoraOrbFloat ${duration || 9}s ease-in-out ${delay || 0}s infinite`,
      pointerEvents: 'none',
    }} />
  )
}

// ── Decorative ring ─────────────────────────────────────────
function FloatRing({ size, top, left, right, bottom, border, delay, reverse }) {
  return (
    <div style={{
      position: 'absolute',
      width: size, height: size,
      borderRadius: '50%',
      border: `1px solid ${border}`,
      top, left, right, bottom,
      animation: `glamoraRingSpin ${reverse ? '20s' : '28s'} linear ${delay || 0}s infinite ${reverse ? 'reverse' : 'normal'}`,
      pointerEvents: 'none',
    }} />
  )
}

// ── Google SVG Logo ─────────────────────────────────────────
function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24">
      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" fill="#FBBC05"/>
      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
    </svg>
  )
}

// ── Facebook SVG Logo ───────────────────────────────────────
function FacebookIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24">
      <rect width="24" height="24" rx="5" fill="#1877F2"/>
      <path d="M16.5 8H14c-.3 0-.5.2-.5.5V10h3l-.5 3H13.5v8H10.5v-8H9V10h1.5V8.5C10.5 6.6 11.9 5 14 5h2.5v3z" fill="white"/>
    </svg>
  )
}

// ── Global keyframes injected once ──────────────────────────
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

export default function LoginPage() {
  const [form, setForm]         = useState({ email: '', password: '' })
  const [loading, setLoading]   = useState(false)
  const [showPw, setShowPw]     = useState(false)
  const [theme, setTheme]       = useState('light')
  const [focusField, setFocusField] = useState(null)
  const cardRef   = useRef(null)
  const rafRef    = useRef(null)
  const tiltRef   = useRef({ rx: 0, ry: 0, tx: 0, ty: 0 })
  const navigate  = useNavigate()
  const setAuth   = useAuthStore(s => s.setAuth)
  const t         = THEMES[theme]

  // Inject keyframes once
  useEffect(() => {
    const id = 'glamora-login-kf'
    if (!document.getElementById(id)) {
      const s = document.createElement('style')
      s.id = id
      s.textContent = KEYFRAMES
      document.head.appendChild(s)
    }
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current) }
  }, [])

  // ── 3D Tilt animation loop ───────────────────────────────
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
    const el = cardRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const cx   = rect.left + rect.width  / 2
    const cy   = rect.top  + rect.height / 2
    tiltRef.current.tx =  (e.clientX - cx) / (rect.width  / 2) * 10
    tiltRef.current.ty = -(e.clientY - cy) / (rect.height / 2) * 8
  }, [])

  const handleMouseLeave = useCallback(() => {
    tiltRef.current.tx = 0
    tiltRef.current.ty = 0
  }, [])

  const handleTouchMove = useCallback((e) => {
    const el = cardRef.current
    if (!el || !e.touches[0]) return
    const rect = el.getBoundingClientRect()
    const cx   = rect.left + rect.width  / 2
    const cy   = rect.top  + rect.height / 2
    tiltRef.current.tx =  (e.touches[0].clientX - cx) / (rect.width  / 2) * 7
    tiltRef.current.ty = -(e.touches[0].clientY - cy) / (rect.height / 2) * 5
  }, [])

  // ── Form handlers ────────────────────────────────────────
  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    try {
      const res = await login(form)
      setAuth(res.user, res.token)
      toast.success('Selamat datang kembali, ' + res.user.nama + '! 🎀')
      navigate('/')
    } catch (err) {
      toast.error(err.response?.data?.message || 'Email atau password salah')
    } finally {
      setLoading(false)
    }
  }

  const handleGoogle   = () => { window.location.href = '/api/auth/google'   }
  const handleFacebook = () => { window.location.href = '/api/auth/facebook' }

  // ── Responsive helpers ───────────────────────────────────
  const isNarrow = typeof window !== 'undefined' && window.innerWidth < 900
  const [narrow, setNarrow] = useState(isNarrow)

  useEffect(() => {
    const onResize = () => setNarrow(window.innerWidth < 900)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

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
        // Animated background
        background: t.bg,
        backgroundSize: t.bgSize,
        animation: 'glamoraBgDrift 14s ease infinite',
      }}
    >
      {/* ── Floating orbs ── */}
      <FloatOrb size="380px" top="-80px" left="-80px"   color={t.orbA} delay={0}   duration={10} />
      <FloatOrb size="280px" bottom="-60px" right="-60px" color={t.orbB} delay={3}   duration={12} />
      <FloatOrb size="200px" top="35%"  right="6%"      color={t.orbC} delay={1.5} duration={8}  />
      <FloatOrb size="160px" bottom="18%" left="4%"     color={t.orbA} delay={5}   duration={11} />

      {/* ── Decorative rings ── */}
      <FloatRing size="480px" top="-120px" right="-120px" border={t.floatBorder} delay={0}   />
      <FloatRing size="320px" bottom="-80px" left="-80px"  border={t.floatBorder} delay={0} reverse />

      {/* ── Decorative dots ── */}
      {[
        { top: '18%', left: '8%',  d: '0s'   },
        { top: '72%', right: '12%', d: '1.5s' },
        { top: '44%', left: '4%',  d: '3s'   },
      ].map((p, i) => (
        <div key={i} style={{
          position: 'absolute', width: 6, height: 6, borderRadius: '50%',
          background: t.inputFocus, opacity: 0.4,
          top: p.top, left: p.left, right: p.right,
          animation: `glamoraDotPulse 5s ease-in-out ${p.d} infinite`,
          pointerEvents: 'none',
        }} />
      ))}

      {/* ── Theme switcher ── */}
      <div style={{
        position: 'absolute', top: 20, right: 20, zIndex: 30,
        display: 'flex', gap: 8, alignItems: 'center',
      }}>
        {Object.entries(THEMES).map(([key, th]) => (
          <button key={key} onClick={() => setTheme(key)} title={th.name}
            style={{
              width: 24, height: 24, borderRadius: '50%', border: 'none',
              background: th.swatch, cursor: 'pointer',
              outline: theme === key ? `3px solid ${t.inputFocus}` : '3px solid transparent',
              outlineOffset: 2,
              transform: theme === key ? 'scale(1.25)' : 'scale(1)',
              transition: 'transform 0.2s, outline-color 0.2s',
              boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
            }}
          />
        ))}
      </div>

      {/* ── Card wrapper (two-column on wide, single-column on narrow) ── */}
      <div
        ref={cardRef}
        style={{
          width: '100%',
          maxWidth: narrow ? 440 : 900,
          borderRadius: 28,
          background: narrow ? t.cardBg : 'transparent',
          border: narrow ? `1px solid ${t.cardBorder}` : 'none',
          backdropFilter: narrow ? 'blur(22px)' : 'none',
          WebkitBackdropFilter: narrow ? 'blur(22px)' : 'none',
          boxShadow: narrow ? t.cardShadow : 'none',
          overflow: 'hidden',
          display: 'grid',
          gridTemplateColumns: narrow ? '1fr' : '1fr 1fr',
          willChange: 'transform',
          transformStyle: 'preserve-3d',
          animation: 'glamoraFadeUp 0.5s ease both',
          position: 'relative',
          zIndex: 10,
        }}
      >

        {/* ── LEFT PANEL (brand, hidden on mobile) ── */}
        {!narrow && (
          <div style={{
            background: t.panelLeft,
            padding: '56px 44px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            position: 'relative',
            overflow: 'hidden',
          }}>
            {/* Panel decorative circles */}
            {[
              { w: 260, h: 260, top: -60, right: -60 },
              { w: 180, h: 180, bottom: -40, left: -40 },
              { w: 90,  h: 90,  top: '42%', right: 24 },
            ].map((s, i) => (
              <div key={i} style={{
                position: 'absolute',
                width: s.w, height: s.h,
                borderRadius: '50%',
                background: 'rgba(255,255,255,0.06)',
                top: s.top, right: s.right, bottom: s.bottom, left: s.left,
              }} />
            ))}

            {/* Logo */}
            <div style={{ position: 'relative', zIndex: 2 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 48 }}>
                <div style={{
                  width: 44, height: 44, borderRadius: '50%',
                  background: t.logoRing,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  boxShadow: `0 4px 16px ${t.btnShadow}`,
                }}>
                  <Sparkles size={20} color="white" />
                </div>
                <div>
                  <p style={{ fontFamily: "'Playfair Display', serif", fontWeight: 700, fontSize: 20, color: 'white', lineHeight: 1 }}>GLAMORA</p>
                  <p style={{ fontSize: 9, color: 'rgba(255,255,255,0.6)', letterSpacing: '3px', fontWeight: 600, textTransform: 'uppercase' }}>beauty store</p>
                </div>
              </div>

              <h1 style={{
                fontFamily: "'Playfair Display', serif",
                fontSize: 34, fontWeight: 400,
                color: 'white', lineHeight: 1.25,
                marginBottom: 20,
                fontStyle: 'italic',
              }}>
                Temukan<br />kecantikan<br />terbaikmu.
              </h1>

              <p style={{
                fontSize: 14, color: 'rgba(255,255,255,0.65)',
                lineHeight: 1.75, maxWidth: 280, fontFamily: "'DM Sans', sans-serif",
                fontWeight: 300,
              }}>
                Ribuan produk kosmetik original pilihan terbaik hadir untuk menemani hari-harimu.
              </p>
            </div>

            {/* Feature badges */}
            <div style={{ position: 'relative', zIndex: 2 }}>
              {[
                '✅ 100% Produk Original',
                '🚚 Gratis Ongkir min. Rp 99K',
                '💳 Pembayaran Aman',
                '↩️ Retur 7 Hari',
              ].map(f => (
                <div key={f} style={{
                  display: 'flex', alignItems: 'center', gap: 10,
                  background: t.featureBg,
                  borderRadius: 10, padding: '10px 14px',
                  marginBottom: 8,
                }}>
                  <span style={{ fontSize: 13, color: 'rgba(255,255,255,0.85)', fontFamily: "'DM Sans', sans-serif", fontWeight: 400 }}>{f}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── RIGHT PANEL — Glass Form ── */}
        <div style={{
          background: t.cardBg,
          backdropFilter: 'blur(22px)',
          WebkitBackdropFilter: 'blur(22px)',
          border: narrow ? 'none' : `1px solid ${t.cardBorder}`,
          borderLeft: narrow ? 'none' : `1px solid ${t.cardBorder}`,
          padding: narrow ? '36px 28px' : '52px 44px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          position: 'relative',
          overflow: 'hidden',
          boxShadow: narrow ? 'none' : t.cardShadow,
          borderRadius: narrow ? 28 : '0 28px 28px 0',
        }}>

          {/* Shimmer overlay */}
          <div style={{
            position: 'absolute', top: 0, left: '-60%',
            width: '50%', height: '100%',
            background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.06), transparent)',
            transform: 'skewX(-18deg)',
            animation: 'glamoraShimmer 8s ease-in-out 2s infinite',
            pointerEvents: 'none',
          }} />

          {/* Mobile logo */}
          {narrow && (
            <Link to="/" style={{ textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 10, marginBottom: 28 }}>
              <div style={{
                width: 38, height: 38, borderRadius: '50%',
                background: t.logoRing,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>
                <Sparkles size={16} color="white" />
              </div>
              <div>
                <p style={{ fontFamily: "'Playfair Display', serif", fontWeight: 700, fontSize: 17, color: t.textDark, lineHeight: 1 }}>GLAMORA</p>
                <p style={{ fontSize: 8, color: t.inputFocus, letterSpacing: '2px', fontWeight: 600, textTransform: 'uppercase' }}>BEAUTY STORE</p>
              </div>
            </Link>
          )}

          {/* Heading */}
          <div style={{ marginBottom: 28 }}>
            <p style={{ fontSize: 11, letterSpacing: '2.5px', textTransform: 'uppercase', color: t.textMuted, fontFamily: "'DM Sans', sans-serif", fontWeight: 500, marginBottom: 6 }}>
              Selamat datang kembali
            </p>
            <h2 style={{
              fontFamily: "'Playfair Display', serif",
              fontSize: narrow ? 26 : 30,
              fontWeight: 400,
              color: t.textDark,
              lineHeight: 1.2,
            }}>
              Masuk ke akun<br /><em>Glamora</em> kamu
            </h2>
          </div>

          {/* Social buttons */}
          <div style={{ display: 'flex', gap: 10, marginBottom: 20 }}>
            {[
              { label: 'Google', icon: <GoogleIcon />, fn: handleGoogle },
              { label: 'Facebook', icon: <FacebookIcon />, fn: handleFacebook },
            ].map(({ label, icon, fn }) => (
              <button key={label} onClick={fn} style={{
                flex: 1, padding: '11px 10px',
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                background: t.socialBg,
                border: `1.5px solid ${t.socialBorder}`,
                borderRadius: 12,
                fontSize: 13, fontWeight: 600,
                color: t.textDark,
                cursor: 'pointer',
                transition: 'all 0.22s ease',
                fontFamily: "'DM Sans', sans-serif",
              }}
                onMouseEnter={e => {
                  e.currentTarget.style.background = t.socialHoverBg
                  e.currentTarget.style.borderColor = t.socialHoverBorder
                  e.currentTarget.style.transform = 'translateY(-2px)'
                  e.currentTarget.style.boxShadow = `0 6px 18px ${t.inputFocusShadow}`
                }}
                onMouseLeave={e => {
                  e.currentTarget.style.background = t.socialBg
                  e.currentTarget.style.borderColor = t.socialBorder
                  e.currentTarget.style.transform = 'translateY(0)'
                  e.currentTarget.style.boxShadow = 'none'
                }}
              >
                {icon}
                <span style={{ whiteSpace: 'nowrap' }}>{label}</span>
              </button>
            ))}
          </div>

          {/* Divider */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
            <div style={{ flex: 1, height: 1, background: t.dividerColor }} />
            <span style={{ fontSize: 11, color: t.dividerText, letterSpacing: '1.5px', textTransform: 'uppercase', fontFamily: "'DM Sans', sans-serif" }}>atau</span>
            <div style={{ flex: 1, height: 1, background: t.dividerColor }} />
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit}>
            {/* Email */}
            <div style={{ marginBottom: 16 }}>
              <label style={{
                display: 'block', fontSize: 11, fontWeight: 600,
                color: t.labelColor, marginBottom: 7,
                letterSpacing: '1px', textTransform: 'uppercase',
                fontFamily: "'DM Sans', sans-serif",
              }}>Email</label>
              <div style={{ position: 'relative' }}>
                <Mail size={15} color={focusField === 'email' ? t.inputFocus : t.textMuted}
                  style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none', transition: 'color 0.2s' }} />
                <input
                  type="email" required
                  value={form.email}
                  onChange={e => setForm({ ...form, email: e.target.value })}
                  onFocus={() => setFocusField('email')}
                  onBlur={() => setFocusField(null)}
                  placeholder="email@kamu.com"
                  style={{
                    width: '100%', padding: '13px 16px 13px 42px',
                    borderRadius: 12, fontSize: 14,
                    border: `2px solid ${focusField === 'email' ? t.inputFocus : t.inputBorder}`,
                    background: t.inputBg, color: t.textDark,
                    fontFamily: "'DM Sans', sans-serif", outline: 'none',
                    transition: 'border-color 0.2s, box-shadow 0.2s',
                    boxSizing: 'border-box',
                    boxShadow: focusField === 'email' ? `0 0 0 4px ${t.inputFocusShadow}` : 'none',
                  }}
                />
              </div>
            </div>

            {/* Password */}
            <div style={{ marginBottom: 20 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 7 }}>
                <label style={{
                  fontSize: 11, fontWeight: 600, color: t.labelColor,
                  letterSpacing: '1px', textTransform: 'uppercase',
                  fontFamily: "'DM Sans', sans-serif",
                }}>Password</label>
                <a href="#" style={{ fontSize: 12, color: t.linkColor, textDecoration: 'none', fontWeight: 500, fontFamily: "'DM Sans', sans-serif" }}>
                  Lupa password?
                </a>
              </div>
              <div style={{ position: 'relative' }}>
                <Lock size={15} color={focusField === 'pw' ? t.inputFocus : t.textMuted}
                  style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none', transition: 'color 0.2s' }} />
                <input
                  type={showPw ? 'text' : 'password'} required
                  value={form.password}
                  onChange={e => setForm({ ...form, password: e.target.value })}
                  onFocus={() => setFocusField('pw')}
                  onBlur={() => setFocusField(null)}
                  placeholder="Password kamu"
                  style={{
                    width: '100%', padding: '13px 44px 13px 42px',
                    borderRadius: 12, fontSize: 14,
                    border: `2px solid ${focusField === 'pw' ? t.inputFocus : t.inputBorder}`,
                    background: t.inputBg, color: t.textDark,
                    fontFamily: "'DM Sans', sans-serif", outline: 'none',
                    transition: 'border-color 0.2s, box-shadow 0.2s',
                    boxSizing: 'border-box',
                    boxShadow: focusField === 'pw' ? `0 0 0 4px ${t.inputFocusShadow}` : 'none',
                  }}
                />
                <button type="button" onClick={() => setShowPw(!showPw)} style={{
                  position: 'absolute', right: 14, top: '50%', transform: 'translateY(-50%)',
                  background: 'none', border: 'none', cursor: 'pointer', padding: 0,
                }}>
                  {showPw
                    ? <EyeOff size={17} color={t.textMuted} />
                    : <Eye size={17} color={t.textMuted} />
                  }
                </button>
              </div>
            </div>

            {/* Submit */}
            <button type="submit" disabled={loading} style={{
              width: '100%', padding: '14px',
              background: loading ? t.btnDisabled : t.btnGradient,
              border: 'none', borderRadius: 12, color: 'white',
              fontSize: 13, fontWeight: 700, letterSpacing: '1.5px',
              textTransform: 'uppercase',
              cursor: loading ? 'not-allowed' : 'pointer',
              boxShadow: loading ? 'none' : `0 6px 22px ${t.btnShadow}`,
              transition: 'all 0.25s ease',
              fontFamily: "'DM Sans', sans-serif",
              position: 'relative', overflow: 'hidden',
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
              {loading ? 'Memproses...' : 'Masuk ke Glamora'}
            </button>
          </form>

          {/* Sign up */}
          <p style={{
            textAlign: 'center', fontSize: 13,
            color: t.textMuted, marginTop: 22,
            fontFamily: "'DM Sans', sans-serif", fontWeight: 400,
          }}>
            Belum punya akun?{' '}
            <Link to="/register" style={{ color: t.linkColor, fontWeight: 700, textDecoration: 'none' }}>
              Daftar sekarang
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}