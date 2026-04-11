import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuthStore } from '../store/authStore'
import { register } from '../api/auth'
import toast from 'react-hot-toast'
import { Eye, EyeOff } from 'lucide-react'

export default function RegisterPage() {
  const [form, setForm]       = useState({ nama: '', email: '', password: '', password_confirmation: '' })
  const [loading, setLoading] = useState(false)
  const [showPw, setShowPw]   = useState(false)
  const navigate  = useNavigate()
  const setAuth   = useAuthStore(s => s.setAuth)

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (form.password !== form.password_confirmation) {
      toast.error('Password tidak cocok!'); return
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
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{
      minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: 'linear-gradient(135deg, #FFF0F5 0%, #FFE4EF 50%, #FFF8FB 100%)',
      padding: 24,
    }}>
      <div style={{ width: '100%', maxWidth: 460, background: 'white', borderRadius: 24, padding: '40px 36px', boxShadow: '0 8px 48px rgba(233,30,140,0.12)' }}>
        <Link to="/" style={{ textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 10, marginBottom: 32 }}>
          <div style={{ width: 38, height: 38, borderRadius: '50%', background: 'linear-gradient(135deg, #FF6B9D, #E91E8C)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <span style={{ color: 'white', fontSize: 16 }}>✿</span>
          </div>
          <p style={{ fontFamily: "'Playfair Display', serif", fontWeight: 700, fontSize: 18, color: '#2D1B35' }}>GLAMORA</p>
        </Link>

        <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: 26, fontWeight: 700, color: '#2D1B35', marginBottom: 6 }}>Buat Akun Baru</h2>
        <p style={{ fontSize: 14, color: '#8B7B8B', marginBottom: 28 }}>Bergabung dengan ribuan pelanggan Glamora</p>

        <form onSubmit={handleSubmit}>
          {[
            { key: 'nama',     label: 'Nama Lengkap', type: 'text',  placeholder: 'Nama kamu' },
            { key: 'email',    label: 'Email',        type: 'email', placeholder: 'email@kamu.com' },
          ].map(field => (
            <div key={field.key} style={{ marginBottom: 18 }}>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#2D1B35', marginBottom: 7 }}>{field.label}</label>
              <input
                type={field.type} required
                value={form[field.key]}
                onChange={e => setForm({ ...form, [field.key]: e.target.value })}
                placeholder={field.placeholder}
                style={{
                  width: '100%', padding: '13px 16px', borderRadius: 12,
                  border: '2px solid #FFD6E8', fontSize: 14,
                  fontFamily: "'DM Sans', sans-serif", outline: 'none', boxSizing: 'border-box',
                }}
                onFocus={e => e.target.style.borderColor = '#FF6B9D'}
                onBlur={e => e.target.style.borderColor = '#FFD6E8'}
              />
            </div>
          ))}

          <div style={{ marginBottom: 18, position: 'relative' }}>
            <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#2D1B35', marginBottom: 7 }}>Password</label>
            <input
              type={showPw ? 'text' : 'password'} required minLength={8}
              value={form.password}
              onChange={e => setForm({ ...form, password: e.target.value })}
              placeholder="Minimal 8 karakter"
              style={{
                width: '100%', padding: '13px 48px 13px 16px', borderRadius: 12,
                border: '2px solid #FFD6E8', fontSize: 14,
                fontFamily: "'DM Sans', sans-serif", outline: 'none', boxSizing: 'border-box',
              }}
              onFocus={e => e.target.style.borderColor = '#FF6B9D'}
              onBlur={e => e.target.style.borderColor = '#FFD6E8'}
            />
            <button type="button" onClick={() => setShowPw(!showPw)}
              style={{ position: 'absolute', right: 14, bottom: 14, background: 'none', border: 'none', cursor: 'pointer' }}>
              {showPw ? <EyeOff size={18} color="#8B7B8B" /> : <Eye size={18} color="#8B7B8B" />}
            </button>
          </div>

          <div style={{ marginBottom: 28 }}>
            <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#2D1B35', marginBottom: 7 }}>Konfirmasi Password</label>
            <input
              type="password" required
              value={form.password_confirmation}
              onChange={e => setForm({ ...form, password_confirmation: e.target.value })}
              placeholder="Ulangi password"
              style={{
                width: '100%', padding: '13px 16px', borderRadius: 12,
                border: '2px solid #FFD6E8', fontSize: 14,
                fontFamily: "'DM Sans', sans-serif", outline: 'none', boxSizing: 'border-box',
              }}
              onFocus={e => e.target.style.borderColor = '#FF6B9D'}
              onBlur={e => e.target.style.borderColor = '#FFD6E8'}
            />
          </div>

          <button type="submit" disabled={loading} style={{
            width: '100%', padding: '14px',
            background: loading ? '#FFB3D1' : 'linear-gradient(135deg, #FF6B9D, #E91E8C)',
            border: 'none', borderRadius: 12, color: 'white',
            fontSize: 15, fontWeight: 700, cursor: loading ? 'not-allowed' : 'pointer',
            boxShadow: '0 4px 16px rgba(233,30,140,0.3)',
          }}>
            {loading ? 'Membuat akun...' : 'Daftar Sekarang'}
          </button>
        </form>

        <p style={{ textAlign: 'center', fontSize: 13, color: '#8B7B8B', marginTop: 24 }}>
          Sudah punya akun?{' '}
          <Link to="/login" style={{ color: '#E91E8C', fontWeight: 700, textDecoration: 'none' }}>Masuk</Link>
        </p>
      </div>
    </div>
  )
}