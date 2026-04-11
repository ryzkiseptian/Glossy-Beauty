import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useCartStore } from '../store/cartStore'
import { useAuthStore } from '../store/authStore'
import { createCheckout, applyVoucher } from '../api/checkout'
import toast from 'react-hot-toast'
import { Tag } from 'lucide-react'
 
const formatRp = (n) => 'Rp ' + Number(n).toLocaleString('id-ID')
 
const KURIRS = [
  { value: 'JNE',    label: 'JNE',    services: [{ value: 'REG', label: 'Reguler (3-4 hari)', harga: 16000 }, { value: 'OKE', label: 'Oke (5-7 hari)', harga: 12000 }] },
  { value: 'JT',     label: 'J&T',    services: [{ value: 'EZ',  label: 'Express (2-3 hari)', harga: 18000 }, { value: 'ECO', label: 'Ekonomi (4-5 hari)', harga: 13000 }] },
  { value: 'SICEPAT',label: 'SiCepat',services: [{ value: 'REG', label: 'Reguler (3-4 hari)', harga: 15000 }, { value: 'BEST', label: 'Best (1-2 hari)', harga: 22000 }] },
]
 
const PAYMENTS = [
  { value: 'transfer',  label: 'Transfer Bank',  icon: '🏦' },
  { value: 'midtrans',  label: 'Midtrans (All)', icon: '💳' },
  { value: 'gopay',     label: 'GoPay',          icon: '💚' },
  { value: 'ovo',       label: 'OVO',            icon: '💜' },
  { value: 'cod',       label: 'COD',            icon: '🚚' },
]
 
export default function CheckoutPage() {
  const items     = useCartStore(s => s.items)
  const getTotal  = useCartStore(s => s.getTotal)
  const clearCart = useCartStore(s => s.clearCart)
  const user      = useAuthStore(s => s.user)
  const navigate  = useNavigate()
 
  const [form, setForm] = useState({
    nama_penerima:  user?.nama || '',
    no_hp_penerima: user?.no_telepon || '',
    alamat_kirim:   '',
    kota:           '',
    kode_pos:       '',
  })
  const [kurir, setKurir]           = useState('')
  const [layanan, setLayanan]       = useState(null)
  const [metode, setMetode]         = useState('')
  const [voucher, setVoucher]       = useState('')
  const [voucherApplied, setVoucherApplied] = useState(null)
  const [loading, setLoading]       = useState(false)
  const [step, setStep]             = useState(1) // 1=alamat, 2=pengiriman, 3=pembayaran
 
  const subtotal  = getTotal()
  const ongkir    = layanan?.harga || 0
  const diskon    = voucherApplied?.diskon || 0
  const total     = subtotal + ongkir - diskon
 
  const handleVoucher = async () => {
    if (!voucher) return
    try {
      const res = await applyVoucher(voucher, subtotal)
      setVoucherApplied(res)
      toast.success(`Voucher berhasil! Hemat ${formatRp(res.diskon)} 🎉`)
    } catch (err) {
      toast.error(err.response?.data?.message || 'Voucher tidak valid')
    }
  }
 
  const handleCheckout = async () => {
    if (!form.nama_penerima || !form.alamat_kirim || !form.kota) {
      toast.error('Lengkapi data pengiriman'); return
    }
    if (!kurir || !layanan) { toast.error('Pilih kurir'); return }
    if (!metode) { toast.error('Pilih metode pembayaran'); return }
 
    setLoading(true)
    try {
      const res = await createCheckout({
        ...form,
        kurir,
        layanan_kurir: layanan.value,
        ongkir:    layanan.harga,
        metode_bayar: metode,
        voucher_kode: voucherApplied ? voucher : null,
        items: items.map(i => ({ id_produk: i.id_produk, jumlah: i.jumlah, nama_shade: i.nama_shade })),
      })
      clearCart()
      navigate(`/pesanan/${res.kode_pesanan}`)
    } catch (err) {
      toast.error(err.response?.data?.message || 'Checkout gagal')
    } finally {
      setLoading(false)
    }
  }
 
  return (
    <div style={{ background: '#FFF8FB', minHeight: '100vh' }}>
      <div style={{ maxWidth: 1100, margin: '0 auto', padding: '28px 24px' }}>
        {/* Step bar */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 0, marginBottom: 36 }}>
          {['Alamat', 'Pengiriman', 'Pembayaran'].map((s, i) => (
            <div key={s} style={{ display: 'flex', alignItems: 'center' }}>
              <div style={{
                display: 'flex', flexDirection: 'column', alignItems: 'center', cursor: 'pointer',
              }} onClick={() => setStep(i + 1)}>
                <div style={{
                  width: 36, height: 36, borderRadius: '50%',
                  background: step >= i + 1 ? 'linear-gradient(135deg, #FF6B9D, #E91E8C)' : '#FFE4EF',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  color: step >= i + 1 ? 'white' : '#FFB3D1',
                  fontWeight: 700, fontSize: 14, transition: 'all 0.2s',
                }}>{i + 1}</div>
                <span style={{ fontSize: 11, marginTop: 6, fontWeight: 600, color: step >= i + 1 ? '#E91E8C' : '#8B7B8B' }}>{s}</span>
              </div>
              {i < 2 && <div style={{ width: 80, height: 2, background: step > i + 1 ? '#FF6B9D' : '#FFE4EF', margin: '0 8px', marginBottom: 18 }} />}
            </div>
          ))}
        </div>
 
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 340px', gap: 24, alignItems: 'flex-start' }}>
 
          {/* Left: Forms */}
          <div style={{ background: 'white', borderRadius: 20, padding: 28, boxShadow: '0 4px 24px rgba(233,30,140,0.07)' }}>
 
            {/* Step 1: Alamat */}
            {step === 1 && (
              <div>
                <h3 style={{ fontFamily: "'Playfair Display', serif", fontSize: 18, fontWeight: 700, color: '#2D1B35', marginBottom: 20 }}>Data Pengiriman</h3>
                {[
                  { key: 'nama_penerima',  label: 'Nama Penerima',  type: 'text',     ph: 'Nama lengkap penerima' },
                  { key: 'no_hp_penerima', label: 'No. HP Penerima',type: 'tel',      ph: '08xxxxxxxxxx' },
                  { key: 'alamat_kirim',   label: 'Alamat Lengkap', type: 'textarea', ph: 'Jl. nama jalan, RT/RW, kelurahan...' },
                  { key: 'kota',           label: 'Kota',           type: 'text',     ph: 'Jakarta Selatan' },
                  { key: 'kode_pos',       label: 'Kode Pos',       type: 'text',     ph: '12345' },
                ].map(f => (
                  <div key={f.key} style={{ marginBottom: 18 }}>
                    <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#2D1B35', marginBottom: 7 }}>{f.label}</label>
                    {f.type === 'textarea' ? (
                      <textarea
                        rows={3}
                        value={form[f.key]}
                        onChange={e => setForm({ ...form, [f.key]: e.target.value })}
                        placeholder={f.ph}
                        style={{
                          width: '100%', padding: '13px 16px', borderRadius: 12,
                          border: '2px solid #FFD6E8', fontSize: 14,
                          fontFamily: "'DM Sans', sans-serif", outline: 'none', resize: 'vertical', boxSizing: 'border-box',
                        }}
                        onFocus={e => e.target.style.borderColor = '#FF6B9D'}
                        onBlur={e => e.target.style.borderColor = '#FFD6E8'}
                      />
                    ) : (
                      <input
                        type={f.type} value={form[f.key]}
                        onChange={e => setForm({ ...form, [f.key]: e.target.value })}
                        placeholder={f.ph}
                        style={{
                          width: '100%', padding: '13px 16px', borderRadius: 12,
                          border: '2px solid #FFD6E8', fontSize: 14,
                          fontFamily: "'DM Sans', sans-serif", outline: 'none', boxSizing: 'border-box',
                        }}
                        onFocus={e => e.target.style.borderColor = '#FF6B9D'}
                        onBlur={e => e.target.style.borderColor = '#FFD6E8'}
                      />
                    )}
                  </div>
                ))}
                <button onClick={() => setStep(2)} className="btn-pink" style={{ padding: '13px 32px', marginTop: 8 }}>
                  Lanjut ke Pengiriman →
                </button>
              </div>
            )}
 
            {/* Step 2: Pengiriman */}
            {step === 2 && (
              <div>
                <h3 style={{ fontFamily: "'Playfair Display', serif", fontSize: 18, fontWeight: 700, color: '#2D1B35', marginBottom: 20 }}>Pilih Pengiriman</h3>
                {KURIRS.map(k => (
                  <div key={k.value} style={{ marginBottom: 16 }}>
                    <div style={{
                      padding: '14px 18px', borderRadius: 12, marginBottom: 8,
                      background: kurir === k.value ? '#FFF0F5' : '#FFF8FB',
                      border: `2px solid ${kurir === k.value ? '#FF6B9D' : '#FFE4EF'}`,
                      cursor: 'pointer', fontWeight: 700, color: '#2D1B35', fontSize: 14,
                      transition: 'all 0.15s',
                    }} onClick={() => setKurir(k.value)}>
                      {k.label}
                    </div>
                    {kurir === k.value && k.services.map(svc => (
                      <div key={svc.value}
                        onClick={() => setLayanan(svc)}
                        style={{
                          padding: '11px 18px 11px 32px', borderRadius: 10, marginBottom: 6,
                          background: layanan?.value === svc.value ? '#FFF0F5' : 'white',
                          border: `1.5px solid ${layanan?.value === svc.value ? '#E91E8C' : '#FFE4EF'}`,
                          cursor: 'pointer', display: 'flex', justifyContent: 'space-between', fontSize: 13,
                          transition: 'all 0.15s',
                        }}
                      >
                        <span style={{ color: '#2D1B35' }}>{svc.label}</span>
                        <span style={{ fontWeight: 700, color: '#E91E8C' }}>{formatRp(svc.harga)}</span>
                      </div>
                    ))}
                  </div>
                ))}
                <div style={{ display: 'flex', gap: 12, marginTop: 8 }}>
                  <button onClick={() => setStep(1)} className="btn-outline" style={{ padding: '12px 24px' }}>← Kembali</button>
                  <button onClick={() => setStep(3)} className="btn-pink" style={{ padding: '12px 24px' }}>Lanjut ke Pembayaran →</button>
                </div>
              </div>
            )}
 
            {/* Step 3: Pembayaran */}
            {step === 3 && (
              <div>
                <h3 style={{ fontFamily: "'Playfair Display', serif", fontSize: 18, fontWeight: 700, color: '#2D1B35', marginBottom: 20 }}>Metode Pembayaran</h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 28 }}>
                  {PAYMENTS.map(p => (
                    <div key={p.value}
                      onClick={() => setMetode(p.value)}
                      style={{
                        padding: '14px 18px', borderRadius: 12, cursor: 'pointer',
                        border: `2px solid ${metode === p.value ? '#E91E8C' : '#FFE4EF'}`,
                        background: metode === p.value ? '#FFF0F5' : 'white',
                        display: 'flex', alignItems: 'center', gap: 12,
                        transition: 'all 0.15s',
                      }}
                    >
                      <span style={{ fontSize: 24 }}>{p.icon}</span>
                      <span style={{ fontSize: 14, fontWeight: 600, color: '#2D1B35' }}>{p.label}</span>
                      {metode === p.value && (
                        <span style={{ marginLeft: 'auto', color: '#E91E8C', fontWeight: 700 }}>✓</span>
                      )}
                    </div>
                  ))}
                </div>
 
                {/* Voucher */}
                <div style={{ marginBottom: 28 }}>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 700, color: '#2D1B35', marginBottom: 8 }}>
                    <Tag size={14} style={{ marginRight: 6, verticalAlign: 'middle' }} />
                    Voucher / Kode Promo
                  </label>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <input
                      type="text" value={voucher}
                      onChange={e => setVoucher(e.target.value.toUpperCase())}
                      placeholder="Masukkan kode voucher"
                      disabled={!!voucherApplied}
                      style={{
                        flex: 1, padding: '12px 16px', borderRadius: 12,
                        border: `2px solid ${voucherApplied ? '#00C897' : '#FFD6E8'}`,
                        fontSize: 13, fontFamily: "'DM Sans', sans-serif",
                        outline: 'none', boxSizing: 'border-box',
                        background: voucherApplied ? '#E8F5E9' : 'white',
                      }}
                    />
                    <button onClick={voucherApplied ? () => { setVoucherApplied(null); setVoucher('') } : handleVoucher}
                      style={{
                        padding: '12px 20px', borderRadius: 12, border: 'none',
                        background: voucherApplied ? '#FF6B9D' : '#E91E8C',
                        color: 'white', fontWeight: 700, fontSize: 13, cursor: 'pointer',
                      }}>
                      {voucherApplied ? 'Hapus' : 'Pakai'}
                    </button>
                  </div>
                  {voucherApplied && (
                    <p style={{ fontSize: 12, color: '#00C897', fontWeight: 600, marginTop: 6 }}>
                      ✓ Voucher {voucherApplied.nama_voucher} — Hemat {formatRp(voucherApplied.diskon)}
                    </p>
                  )}
                </div>
 
                <div style={{ display: 'flex', gap: 12 }}>
                  <button onClick={() => setStep(2)} className="btn-outline" style={{ padding: '12px 24px' }}>← Kembali</button>
                  <button onClick={handleCheckout} disabled={loading} style={{
                    flex: 1, padding: '14px',
                    background: loading ? '#FFB3D1' : 'linear-gradient(135deg, #FF6B9D, #E91E8C)',
                    border: 'none', borderRadius: 12, color: 'white',
                    fontSize: 15, fontWeight: 700, cursor: loading ? 'not-allowed' : 'pointer',
                    boxShadow: '0 4px 16px rgba(233,30,140,0.3)',
                  }}>
                    {loading ? 'Memproses...' : `Bayar ${formatRp(total)}`}
                  </button>
                </div>
              </div>
            )}
          </div>
 
          {/* Right: Summary */}
          <div style={{ background: 'white', borderRadius: 20, padding: 24, boxShadow: '0 4px 24px rgba(233,30,140,0.07)', position: 'sticky', top: 90 }}>
            <h3 style={{ fontFamily: "'Playfair Display', serif", fontSize: 17, fontWeight: 700, color: '#2D1B35', marginBottom: 18 }}>Ringkasan</h3>
 
            {items.map(item => (
              <div key={`${item.id_produk}-${item.id_shade}`} style={{ display: 'flex', gap: 10, marginBottom: 12, alignItems: 'center' }}>
                <div style={{ width: 44, height: 44, flexShrink: 0, borderRadius: 8, background: '#FFE4EF', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18 }}>
                  {item.foto ? <img src={`/storage/${item.foto}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} onError={e => e.target.src = 'https://placehold.co/44x44/FFE4EF/E91E8C?text=✿'} /> : '✿'}
                </div>
                <div style={{ flex: 1 }}>
                  <p style={{ fontSize: 12, fontWeight: 600, color: '#2D1B35', lineHeight: 1.3 }}>{item.nama_produk}</p>
                  {item.nama_shade && <p style={{ fontSize: 11, color: '#E91E8C' }}>{item.nama_shade}</p>}
                  <p style={{ fontSize: 11, color: '#8B7B8B' }}>x{item.jumlah}</p>
                </div>
                <span style={{ fontSize: 13, fontWeight: 700, color: '#2D1B35', flexShrink: 0 }}>{formatRp(item.harga * item.jumlah)}</span>
              </div>
            ))}
 
            <div style={{ borderTop: '1px solid #FFE4EF', paddingTop: 14, marginTop: 8 }}>
              {[
                { label: 'Subtotal', value: formatRp(subtotal) },
                { label: 'Ongkir',   value: ongkir > 0 ? formatRp(ongkir) : '-' },
                { label: 'Diskon',   value: diskon > 0 ? `-${formatRp(diskon)}` : '-', color: '#00C897' },
              ].map(row => (
                <div key={row.label} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8, fontSize: 13 }}>
                  <span style={{ color: '#8B7B8B' }}>{row.label}</span>
                  <span style={{ fontWeight: 600, color: row.color || '#2D1B35' }}>{row.value}</span>
                </div>
              ))}
              <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: 12, borderTop: '2px solid #FFE4EF', marginTop: 4 }}>
                <span style={{ fontSize: 15, fontWeight: 700, color: '#2D1B35' }}>Total</span>
                <span style={{ fontSize: 18, fontWeight: 700, color: '#E91E8C', fontFamily: "'Playfair Display', serif" }}>{formatRp(total)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
 