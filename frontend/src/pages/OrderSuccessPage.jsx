import { useParams, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { getPesananDetail } from '../api/checkout'
import { CheckCircle, Package, ChevronRight } from 'lucide-react'
 
const formatRp = (n) => 'Rp ' + Number(n).toLocaleString('id-ID')
 
export default function OrderSuccessPage() {
  const { kode } = useParams()
 
  const { data: pesanan, isLoading } = useQuery({
    queryKey: ['pesanan', kode],
    queryFn:  () => getPesananDetail(kode),
  })
 
  if (isLoading) return (
    <div style={{ display: 'flex', justifyContent: 'center', padding: 80 }}>
      <div className="skeleton" style={{ width: 600, height: 400, borderRadius: 20 }} />
    </div>
  )
 
  return (
    <div style={{ background: '#FFF8FB', minHeight: '100vh', padding: '48px 24px' }}>
      <div style={{ maxWidth: 640, margin: '0 auto' }}>
        {/* Success card */}
        <div style={{
          background: 'white', borderRadius: 24, padding: 40,
          boxShadow: '0 8px 48px rgba(233,30,140,0.12)', textAlign: 'center', marginBottom: 24,
        }}>
          {/* Logo */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, marginBottom: 28 }}>
            <div style={{ width: 44, height: 44, borderRadius: '50%', background: 'linear-gradient(135deg, #FF6B9D, #E91E8C)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <span style={{ color: 'white', fontSize: 20 }}>✿</span>
            </div>
            <p style={{ fontFamily: "'Playfair Display', serif", fontWeight: 700, fontSize: 20, color: '#2D1B35' }}>GLAMORA</p>
          </div>
 
          <div style={{ width: 72, height: 72, borderRadius: '50%', background: '#E8F5E9', margin: '0 auto 16px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <CheckCircle size={36} color="#00C897" fill="#00C897" />
          </div>
 
          <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: 26, fontWeight: 700, color: '#2D1B35', marginBottom: 8 }}>
            Terima Kasih! 🎀
          </h2>
          <p style={{ color: '#8B7B8B', fontSize: 14, marginBottom: 24 }}>
            Pesanan kamu berhasil dibuat. Kami akan segera memproses pesananmu.
          </p>
 
          {/* Order code */}
          <div style={{
            background: '#FFF0F5', borderRadius: 14, padding: '16px 24px', marginBottom: 28,
          }}>
            <p style={{ fontSize: 12, color: '#8B7B8B', marginBottom: 6 }}>Nomor Pesanan</p>
            <p style={{ fontFamily: "'Playfair Display', serif", fontSize: 20, fontWeight: 700, color: '#E91E8C', letterSpacing: '1px' }}>
              {kode}
            </p>
          </div>
 
          {pesanan && (
            <div style={{ textAlign: 'left', marginBottom: 28 }}>
              {pesanan.detail?.map(item => (
                <div key={item.id_detail} style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 12 }}>
                  <div style={{ width: 48, height: 48, borderRadius: 10, background: '#FFE4EF', overflow: 'hidden', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20 }}>
                    {item.foto_produk ? <img src={`/storage/${item.foto_produk}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : '✿'}
                  </div>
                  <div style={{ flex: 1 }}>
                    <p style={{ fontSize: 13, fontWeight: 600, color: '#2D1B35' }}>{item.nama_produk}</p>
                    {item.nama_shade && <p style={{ fontSize: 11, color: '#E91E8C' }}>{item.nama_shade}</p>}
                    <p style={{ fontSize: 12, color: '#8B7B8B' }}>x{item.jumlah} · {formatRp(item.subtotal)}</p>
                  </div>
                </div>
              ))}
 
              <div style={{ borderTop: '2px solid #FFE4EF', paddingTop: 14, marginTop: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 15, fontWeight: 700 }}>
                  <span style={{ color: '#2D1B35' }}>Total Pembayaran</span>
                  <span style={{ color: '#E91E8C', fontFamily: "'Playfair Display', serif", fontSize: 18 }}>{formatRp(pesanan.total_harga)}</span>
                </div>
                <p style={{ fontSize: 12, color: '#8B7B8B', marginTop: 6 }}>
                  Metode: {pesanan.metode_bayar?.toUpperCase()} · {pesanan.kurir} {pesanan.layanan_kurir}
                </p>
              </div>
            </div>
          )}
 
          {/* Payment methods icons */}
          <div style={{ display: 'flex', justifyContent: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 28 }}>
            {['Transfer', 'Midtrans', 'GoPay', 'OVO', 'COD', 'GRIS'].map(p => (
              <span key={p} style={{ background: '#FFF0F5', borderRadius: 6, padding: '4px 10px', fontSize: 11, fontWeight: 600, color: '#8B7B8B' }}>{p}</span>
            ))}
          </div>
 
          <Link to="/pesanan">
            <button style={{
              width: '100%', padding: '14px',
              background: 'linear-gradient(135deg, #FF6B9D, #E91E8C)',
              border: 'none', borderRadius: 12, color: 'white',
              fontSize: 14, fontWeight: 700, cursor: 'pointer',
              boxShadow: '0 4px 16px rgba(233,30,140,0.3)',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
            }}>
              <Package size={16} /> Lacak Pesanan
            </button>
          </Link>
          <Link to="/" style={{ textDecoration: 'none' }}>
            <button style={{
              width: '100%', padding: '12px', background: '#FFF0F5',
              border: 'none', borderRadius: 12, color: '#E91E8C',
              fontSize: 13, fontWeight: 600, cursor: 'pointer', marginTop: 10,
            }}>
              Lanjut Belanja
            </button>
          </Link>
        </div>
 
        {/* Voucher promo */}
        <div style={{
          background: 'linear-gradient(135deg, #2D1B35, #4A0E3A)',
          borderRadius: 16, padding: '20px 24px',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        }}>
          <div>
            <p style={{ color: '#FF6B9D', fontSize: 11, fontWeight: 700, letterSpacing: '1px', marginBottom: 4 }}>🎁 HADIAH UNTUK KAMU</p>
            <p style={{ color: 'white', fontSize: 13, fontWeight: 600 }}>Voucher belanja berikutnya</p>
            <p style={{ color: 'rgba(255,255,255,0.6)', fontSize: 11 }}>Min. belanja Rp 50.000</p>
          </div>
          <div style={{ textAlign: 'center' }}>
            <p style={{ fontFamily: "'Playfair Display', serif", fontSize: 26, fontWeight: 700, color: '#FF6B9D' }}>10%</p>
            <p style={{ color: 'rgba(255,255,255,0.7)', fontSize: 10 }}>GLAMORA10</p>
          </div>
        </div>
      </div>
    </div>
  )
}