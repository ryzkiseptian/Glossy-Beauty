import { useState } from 'react'
import { useAuthStore } from '../store/authStore'
import { updateProfile } from '../api/auth'
import { useNavigate } from 'react-router-dom'
import { User, Package, LogOut, Edit2, Save } from 'lucide-react'
import toast from 'react-hot-toast'
 
export default function ProfilePage() {
  const user    = useAuthStore(s => s.user)
  const setAuth = useAuthStore(s => s.setAuth)
  const logout  = useAuthStore(s => s.logout)
  const token   = useAuthStore(s => s.token)
  const navigate = useNavigate()
  const [editing, setEditing] = useState(false)
  const [form, setForm]       = useState({ nama: user?.nama || '', no_telepon: user?.no_telepon || '', alamat: user?.alamat || '' })
  const [loading, setLoading] = useState(false)
 
  const handleSave = async () => {
    setLoading(true)
    try {
      const res = await updateProfile(form)
      setAuth(res, token)
      toast.success('Profil diperbarui! ✨')
      setEditing(false)
    } catch {
      toast.error('Gagal memperbarui profil')
    } finally {
      setLoading(false)
    }
  }
 
  const handleLogout = async () => {
    try { await import('../api/auth').then(m => m.logout()) } catch {}
    logout()
    navigate('/')
    toast.success('Berhasil keluar')
  }
 
  return (
    <div style={{ background: '#FFF8FB', minHeight: '100vh', padding: '32px 24px' }}>
      <div style={{ maxWidth: 900, margin: '0 auto', display: 'grid', gridTemplateColumns: '260px 1fr', gap: 24 }}>
 
        {/* Sidebar */}
        <div>
          <div style={{ background: 'white', borderRadius: 20, padding: 24, boxShadow: '0 4px 24px rgba(233,30,140,0.07)', textAlign: 'center', marginBottom: 16 }}>
            <div style={{
              width: 80, height: 80, borderRadius: '50%', margin: '0 auto 14px',
              background: 'linear-gradient(135deg, #FF6B9D, #E91E8C)',
              display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
            }}>
              {user?.foto_profil
                ? <img src={user.foto_profil} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                : <span style={{ color: 'white', fontSize: 32, fontWeight: 700 }}>{user?.nama?.[0]?.toUpperCase()}</span>
              }
            </div>
            <p style={{ fontWeight: 700, fontSize: 16, color: '#2D1B35', marginBottom: 4 }}>{user?.nama}</p>
            <p style={{ fontSize: 12, color: '#8B7B8B' }}>{user?.email}</p>
          </div>
 
          <div style={{ background: 'white', borderRadius: 20, overflow: 'hidden', boxShadow: '0 4px 24px rgba(233,30,140,0.07)' }}>
            {[
              { icon: <User size={16} />,    label: 'Profil Saya',   active: true,  fn: null },
              { icon: <Package size={16} />, label: 'Pesanan Saya',  active: false, fn: () => navigate('/pesanan') },
              { icon: <LogOut size={16} />,  label: 'Keluar',        active: false, fn: handleLogout, danger: true },
            ].map((item, i) => (
              <button key={i} onClick={item.fn}
                style={{
                  width: '100%', padding: '14px 20px', border: 'none',
                  background: item.active ? '#FFF0F5' : 'white', cursor: 'pointer',
                  display: 'flex', alignItems: 'center', gap: 10, fontSize: 13, fontWeight: 600,
                  color: item.danger ? '#E91E8C' : item.active ? '#E91E8C' : '#2D1B35',
                  borderLeft: item.active ? '3px solid #E91E8C' : '3px solid transparent',
                  borderBottom: '1px solid #FFF0F5', transition: 'all 0.15s', textAlign: 'left',
                }}
              >
                {item.icon} {item.label}
              </button>
            ))}
          </div>
        </div>
 
        {/* Main content */}
        <div style={{ background: 'white', borderRadius: 20, padding: 28, boxShadow: '0 4px 24px rgba(233,30,140,0.07)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
            <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: 20, fontWeight: 700, color: '#2D1B35' }}>Profil Saya</h2>
            <button onClick={() => editing ? handleSave() : setEditing(true)} disabled={loading}
              style={{
                display: 'flex', alignItems: 'center', gap: 6,
                background: editing ? 'linear-gradient(135deg, #FF6B9D, #E91E8C)' : '#FFF0F5',
                border: 'none', borderRadius: 99, padding: '9px 18px',
                color: editing ? 'white' : '#E91E8C', fontSize: 13, fontWeight: 600, cursor: 'pointer',
              }}
            >
              {editing ? <><Save size={14} /> {loading ? 'Menyimpan...' : 'Simpan'}</> : <><Edit2 size={14} /> Edit Profil</>}
            </button>
          </div>
 
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
            {[
              { label: 'Nama Lengkap', key: 'nama',        type: 'text' },
              { label: 'Email',        key: 'email',       type: 'email', readOnly: true, value: user?.email },
              { label: 'No. Telepon',  key: 'no_telepon',  type: 'tel' },
            ].map(f => (
              <div key={f.key} style={{ gridColumn: f.key === 'alamat' ? '1 / -1' : 'auto' }}>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#8B7B8B', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 8 }}>
                  {f.label}
                </label>
                <input
                  type={f.type}
                  value={f.readOnly ? f.value : form[f.key]}
                  onChange={e => !f.readOnly && setForm({ ...form, [f.key]: e.target.value })}
                  disabled={f.readOnly || !editing}
                  style={{
                    width: '100%', padding: '12px 16px', borderRadius: 10,
                    border: `2px solid ${!editing || f.readOnly ? '#F5F5F5' : '#FFD6E8'}`,
                    fontSize: 14, fontFamily: "'DM Sans', sans-serif", outline: 'none',
                    background: !editing || f.readOnly ? '#FAFAFA' : 'white',
                    color: '#2D1B35', boxSizing: 'border-box',
                    transition: 'border-color 0.2s',
                  }}
                />
              </div>
            ))}
            <div style={{ gridColumn: '1 / -1' }}>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#8B7B8B', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 8 }}>Alamat</label>
              <textarea
                rows={3} value={form.alamat}
                onChange={e => setForm({ ...form, alamat: e.target.value })}
                disabled={!editing}
                placeholder="Alamat lengkap kamu..."
                style={{
                  width: '100%', padding: '12px 16px', borderRadius: 10,
                  border: `2px solid ${!editing ? '#F5F5F5' : '#FFD6E8'}`,
                  fontSize: 14, fontFamily: "'DM Sans', sans-serif", outline: 'none',
                  background: !editing ? '#FAFAFA' : 'white', resize: 'vertical', boxSizing: 'border-box',
                }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
 
 