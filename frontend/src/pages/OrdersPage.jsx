import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { getPesanan } from '../api/checkout'
import { Package, ChevronRight } from 'lucide-react'

const formatRp   = (n) => 'Rp ' + Number(n).toLocaleString('id-ID')
const formatTgl  = (d) => d ? new Date(d).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) : '-'
 
const STATUS_BADGE = {
  pending:    { bg: '#FFF9C4', color: '#F57F17', label: 'Menunggu' },
  paid:       { bg: '#E8F5E9', color: '#2E7D32', label: 'Dibayar' },
  processing: { bg: '#E3F2FD', color: '#1565C0', label: 'Diproses' },
  shipped:    { bg: '#E8EAF6', color: '#283593', label: 'Dikirim' },
  delivered:  { bg: '#E8F5E9', color: '#1B5E20', label: 'Diterima' },
  cancelled:  { bg: '#FFEBEE', color: '#C62828', label: 'Dibatalkan' },
}
 
export default function OrdersPage() {
  const { data: pesananList = [], isLoading } = useQuery({
    queryKey: ['pesanan-list'],
    queryFn:  getPesanan,
  })
 
  return (
    <div style={{ background: '#FFF8FB', minHeight: '100vh', padding: '32px 24px' }}>
      <div style={{ maxWidth: 800, margin: '0 auto' }}>
        <h1 style={{ fontFamily: "'Playfair Display', serif", fontSize: 24, fontWeight: 700, color: '#2D1B35', marginBottom: 24 }}>
          Pesanan Saya
        </h1>
 
        {isLoading ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {[...Array(3)].map((_, i) => (
              <div key={i} className="skeleton" style={{ height: 120, borderRadius: 16 }} />
            ))}
          </div>
        ) : pesananList.length === 0 ? (
          <div style={{ background: 'white', borderRadius: 20, padding: '60px 24px', textAlign: 'center', boxShadow: '0 4px 24px rgba(233,30,140,0.07)' }}>
            <div style={{ fontSize: 60, marginBottom: 16 }}>📦</div>
            <p style={{ fontSize: 18, fontWeight: 600, color: '#2D1B35', marginBottom: 8 }}>Belum ada pesanan</p>
            <p style={{ fontSize: 14, color: '#8B7B8B', marginBottom: 24 }}>Yuk mulai belanja produk kecantikan pilihanmu!</p>
            <Link to="/katalog"><button className="btn-pink" style={{ padding: '12px 28px' }}>Mulai Belanja</button></Link>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {pesananList.map(p => {
              const badge = STATUS_BADGE[p.status_pesanan] || STATUS_BADGE.pending
              return (
                <Link key={p.id_pesanan} to={`/pesanan/${p.kode_pesanan}`} style={{ textDecoration: 'none' }}>
                  <div style={{
                    background: 'white', borderRadius: 16, padding: '20px 24px',
                    boxShadow: '0 2px 16px rgba(233,30,140,0.07)',
                    transition: 'all 0.2s', cursor: 'pointer',
                  }}
                    onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = '0 6px 24px rgba(233,30,140,0.12)' }}
                    onMouseLeave={e => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = '0 2px 16px rgba(233,30,140,0.07)' }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
                      <div>
                        <p style={{ fontSize: 14, fontWeight: 700, color: '#E91E8C', fontFamily: "'Playfair Display', serif" }}>{p.kode_pesanan}</p>
                        <p style={{ fontSize: 12, color: '#8B7B8B', marginTop: 2 }}>{formatTgl(p.CreatedDate)}</p>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <span style={{
                          background: badge.bg, color: badge.color,
                          fontSize: 11, fontWeight: 700, padding: '4px 10px', borderRadius: 99,
                        }}>{badge.label}</span>
                        <ChevronRight size={16} color="#8B7B8B" />
                      </div>
                    </div>
 
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: '#8B7B8B' }}>
                        <Package size={14} />
                        {p.detail?.length || 0} item · {p.kurir} {p.layanan_kurir}
                      </div>
                      <p style={{ fontSize: 16, fontWeight: 700, color: '#2D1B35', fontFamily: "'Playfair Display', serif" }}>
                        {formatRp(p.total_harga)}
                      </p>
                    </div>
                  </div>
                </Link>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
 