// ============================================================
// FILE: src/pages/LoginPage.jsx
// ============================================================
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuthStore } from '../store/authStore'
import { login } from '../api/auth'
import toast from 'react-hot-toast'
import { Eye, EyeOff } from 'lucide-react'

export default function LoginPage() {
  const [form, setForm]       = useState({ email: '', password: '' })
  const [loading, setLoading] = useState(false)
  const [showPw, setShowPw]   = useState(false)
  const navigate   = useNavigate()
  const setAuth    = useAuthStore(s => s.setAuth)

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

  const handleGoogle = () => {
    window.location.href = '/api/auth/google'
  }

  return (
    <div style={{
      minHeight: '100vh', display: 'flex',
      background: 'linear-gradient(135deg, #FFF0F5 0%, #FFE4EF 50%, #FFF8FB 100%)',
    }}>
      {/* Left decoration */}
      <div style={{
        flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: 'linear-gradient(135deg, #2D1B35, #4A0E3A)',
        padding: 48, '@media(max-width:768px)': { display: 'none' },
      }}>
        <div style={{ textAlign: 'center', color: 'white' }}>
          <div style={{ fontSize: 72, marginBottom: 24, filter: 'drop-shadow(0 8px 16px rgba(0,0,0,0.3))' }}>✿</div>
          <h1 style={{ fontFamily: "'Playfair Display', serif", fontSize: 36, fontWeight: 700, marginBottom: 16 }}>
            Glamora Beauty
          </h1>
          <p style={{ color: 'rgba(255,255,255,0.7)', fontSize: 16, lineHeight: 1.7, maxWidth: 320 }}>
            Temukan kecantikan terbaik kamu. Ribuan produk kosmetik original siap menemani hari-harimu.
          </p>
          <div style={{ display: 'flex', gap: 12, justifyContent: 'center', marginTop: 36, flexWrap: 'wrap' }}>
            {['✅ 100% Original', '🚚 Gratis Ongkir', '💳 Bayar Aman', '↩️ Easy Return'].map(f => (
              <span key={f} style={{
                background: 'rgba(255,255,255,0.12)', borderRadius: 99,
                padding: '8px 16px', fontSize: 13, fontWeight: 600,
              }}>{f}</span>
            ))}
          </div>
        </div>
      </div>

      {/* Right form */}
      <div style={{
        flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 32,
      }}>
        <div style={{ width: '100%', maxWidth: 420 }}>
          <Link to="/" style={{ textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 10, marginBottom: 36 }}>
            <div style={{ width: 40, height: 40, borderRadius: '50%', background: 'linear-gradient(135deg, #FF6B9D, #E91E8C)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <span style={{ color: 'white', fontSize: 18 }}>✿</span>
            </div>
            <div>
              <p style={{ fontFamily: "'Playfair Display', serif", fontWeight: 700, fontSize: 18, color: '#2D1B35', lineHeight: 1 }}>GLAMORA</p>
              <p style={{ fontSize: 9, color: '#E91E8C', letterSpacing: '2px', fontWeight: 600 }}>BEAUTY STORE</p>
            </div>
          </Link>

          <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: 28, fontWeight: 700, color: '#2D1B35', marginBottom: 6 }}>Selamat Datang</h2>
          <p style={{ fontSize: 14, color: '#8B7B8B', marginBottom: 32 }}>Masuk untuk melanjutkan belanja</p>

          {/* Google */}
          <button onClick={handleGoogle} style={{
            width: '100%', padding: '13px', borderRadius: 12,
            border: '2px solid #FFD6E8', background: 'white',
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10,
            fontSize: 14, fontWeight: 600, color: '#2D1B35', cursor: 'pointer',
            marginBottom: 20, transition: 'border-color 0.2s',
          }}
            onMouseEnter={e => e.currentTarget.style.borderColor = '#FF6B9D'}
            onMouseLeave={e => e.currentTarget.style.borderColor = '#FFD6E8'}
          >
            <span style={{ fontSize: 20 }}>🟢</span> Masuk dengan Google
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
            <div style={{ flex: 1, height: 1, background: '#FFE4EF' }} />
            <span style={{ fontSize: 12, color: '#8B7B8B' }}>atau</span>
            <div style={{ flex: 1, height: 1, background: '#FFE4EF' }} />
          </div>

          <form onSubmit={handleSubmit}>
            {/* Email */}
            <div style={{ marginBottom: 18 }}>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#2D1B35', marginBottom: 7 }}>Email</label>
              <input
                type="email" required
                value={form.email}
                onChange={e => setForm({ ...form, email: e.target.value })}
                placeholder="email@kamu.com"
                style={{
                  width: '100%', padding: '13px 16px', borderRadius: 12,
                  border: '2px solid #FFD6E8', fontSize: 14,
                  fontFamily: "'DM Sans', sans-serif", outline: 'none',
                  transition: 'border-color 0.2s', boxSizing: 'border-box',
                }}
                onFocus={e => e.target.style.borderColor = '#FF6B9D'}
                onBlur={e => e.target.style.borderColor = '#FFD6E8'}
              />
            </div>

            {/* Password */}
            <div style={{ marginBottom: 24, position: 'relative' }}>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#2D1B35', marginBottom: 7 }}>Password</label>
              <input
                type={showPw ? 'text' : 'password'} required
                value={form.password}
                onChange={e => setForm({ ...form, password: e.target.value })}
                placeholder="Password kamu"
                style={{
                  width: '100%', padding: '13px 48px 13px 16px', borderRadius: 12,
                  border: '2px solid #FFD6E8', fontSize: 14,
                  fontFamily: "'DM Sans', sans-serif", outline: 'none',
                  transition: 'border-color 0.2s', boxSizing: 'border-box',
                }}
                onFocus={e => e.target.style.borderColor = '#FF6B9D'}
                onBlur={e => e.target.style.borderColor = '#FFD6E8'}
              />
              <button type="button"
                onClick={() => setShowPw(!showPw)}
                style={{ position: 'absolute', right: 14, bottom: 14, background: 'none', border: 'none', cursor: 'pointer' }}
              >
                {showPw ? <EyeOff size={18} color="#8B7B8B" /> : <Eye size={18} color="#8B7B8B" />}
              </button>
            </div>

            <button type="submit" disabled={loading} style={{
              width: '100%', padding: '14px',
              background: loading ? '#FFB3D1' : 'linear-gradient(135deg, #FF6B9D, #E91E8C)',
              border: 'none', borderRadius: 12, color: 'white',
              fontSize: 15, fontWeight: 700, cursor: loading ? 'not-allowed' : 'pointer',
              boxShadow: '0 4px 16px rgba(233,30,140,0.3)', transition: 'opacity 0.2s',
            }}>
              {loading ? 'Memproses...' : 'Masuk'}
            </button>
          </form>

          <p style={{ textAlign: 'center', fontSize: 13, color: '#8B7B8B', marginTop: 24 }}>
            Belum punya akun?{' '}
            <Link to="/register" style={{ color: '#E91E8C', fontWeight: 700, textDecoration: 'none' }}>
              Daftar sekarang
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}