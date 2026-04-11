import { Link, useNavigate } from 'react-router-dom'
import { Trash2, Plus, Minus, ShoppingBag, ChevronRight } from 'lucide-react'
import { useCartStore } from '../store/cartStore'
import toast from 'react-hot-toast'
 
const formatRp = (n) => 'Rp ' + Number(n).toLocaleString('id-ID')
 
export default function CartPage() {
  const items      = useCartStore(s => s.items)
  const removeItem = useCartStore(s => s.removeItem)
  const updateQty  = useCartStore(s => s.updateQty)
  const getTotal   = useCartStore(s => s.getTotal)
  const navigate   = useNavigate()
 
  const total    = getTotal()
  const ongkir   = total >= 99000 ? 0 : 16000
  const grandTotal = total + ongkir
 
  if (items.length === 0) return (
    <div style={{ minHeight: '60vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 48 }}>
      <div style={{ fontSize: 72, marginBottom: 20 }}>🛒</div>
      <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: 24, fontWeight: 700, color: '#2D1B35', marginBottom: 12 }}>Keranjang Kosong</h2>
      <p style={{ color: '#8B7B8B', fontSize: 14, marginBottom: 28, textAlign: 'center' }}>Belum ada produk di keranjang kamu.<br/>Yuk mulai belanja! 🎀</p>
      <Link to="/katalog">
        <button className="btn-pink" style={{ padding: '13px 32px', fontSize: 14 }}>Mulai Belanja</button>
      </Link>
    </div>
  )
 
  return (
    <div style={{ background: '#FFF8FB', minHeight: '100vh' }}>
      <div style={{ maxWidth: 1100, margin: '0 auto', padding: '28px 24px' }}>
        <h1 style={{ fontFamily: "'Playfair Display', serif", fontSize: 26, fontWeight: 700, color: '#2D1B35', marginBottom: 24 }}>
          Keranjang Belanja ({items.length} item)
        </h1>
 
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 360px', gap: 24, alignItems: 'flex-start' }}>
 
          {/* Cart Items */}
          <div style={{ background: 'white', borderRadius: 20, padding: 24, boxShadow: '0 4px 24px rgba(233,30,140,0.07)' }}>
            {items.map((item, idx) => (
              <div key={`${item.id_produk}-${item.id_shade}`} style={{
                display: 'flex', gap: 16, paddingBottom: 20, marginBottom: 20,
                borderBottom: idx < items.length - 1 ? '1px solid #FFF0F5' : 'none',
              }}>
                {/* Image */}
                <Link to={`/produk/${item.slug}`}>
                  <div style={{
                    width: 90, height: 90, flexShrink: 0, borderRadius: 12, overflow: 'hidden',
                    background: '#FFE4EF', display: 'flex', alignItems: 'center', justifyContent: 'center',
                  }}>
                    {item.foto ? (
                      <img src={`/storage/${item.foto}`} alt={item.nama_produk}
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        onError={e => { e.target.src = 'https://placehold.co/90x90/FFE4EF/E91E8C?text=✿' }}
                      />
                    ) : <span style={{ fontSize: 30 }}>✿</span>}
                  </div>
                </Link>
 
                {/* Detail */}
                <div style={{ flex: 1 }}>
                  <Link to={`/produk/${item.slug}`} style={{ textDecoration: 'none' }}>
                    <p style={{ fontSize: 14, fontWeight: 600, color: '#2D1B35', marginBottom: 4, lineHeight: 1.4 }}>
                      {item.nama_produk}
                    </p>
                  </Link>
                  {item.nama_shade && (
                    <p style={{ fontSize: 12, color: '#E91E8C', marginBottom: 8 }}>Shade: {item.nama_shade}</p>
                  )}
                  <p style={{ fontSize: 15, fontWeight: 700, color: '#E91E8C', marginBottom: 12 }}>{formatRp(item.harga)}</p>
 
                  {/* Qty controls */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div style={{ display: 'flex', alignItems: 'center', border: '1.5px solid #FFD6E8', borderRadius: 99, overflow: 'hidden' }}>
                      <button
                        onClick={() => updateQty(item.id_produk, item.id_shade, item.jumlah - 1)}
                        style={{ width: 32, height: 32, border: 'none', background: '#FFF0F5', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                      >
                        <Minus size={13} color="#E91E8C" />
                      </button>
                      <span style={{ width: 36, textAlign: 'center', fontSize: 14, fontWeight: 700, color: '#2D1B35' }}>{item.jumlah}</span>
                      <button
                        onClick={() => updateQty(item.id_produk, item.id_shade, item.jumlah + 1)}
                        style={{ width: 32, height: 32, border: 'none', background: '#FFF0F5', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                      >
                        <Plus size={13} color="#E91E8C" />
                      </button>
                    </div>
                    <button
                      onClick={() => { removeItem(item.id_produk, item.id_shade); toast.success('Item dihapus') }}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#FF6B9D', display: 'flex', alignItems: 'center', gap: 4, fontSize: 12 }}
                    >
                      <Trash2 size={14} /> Hapus
                    </button>
                  </div>
                </div>
 
                {/* Subtotal */}
                <div style={{ textAlign: 'right', flexShrink: 0 }}>
                  <p style={{ fontSize: 15, fontWeight: 700, color: '#2D1B35' }}>{formatRp(item.harga * item.jumlah)}</p>
                </div>
              </div>
            ))}
          </div>
 
          {/* Order Summary */}
          <div style={{ background: 'white', borderRadius: 20, padding: 24, boxShadow: '0 4px 24px rgba(233,30,140,0.07)', position: 'sticky', top: 90 }}>
            <h3 style={{ fontFamily: "'Playfair Display', serif", fontSize: 18, fontWeight: 700, color: '#2D1B35', marginBottom: 20 }}>Ringkasan Pesanan</h3>
 
            {[
              { label: 'Subtotal', value: formatRp(total) },
              { label: 'Ongkos Kirim', value: ongkir === 0 ? <span style={{ color: '#00C897', fontWeight: 700 }}>GRATIS</span> : formatRp(ongkir) },
            ].map(row => (
              <div key={row.label} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12, fontSize: 14 }}>
                <span style={{ color: '#8B7B8B' }}>{row.label}</span>
                <span style={{ fontWeight: 600, color: '#2D1B35' }}>{row.value}</span>
              </div>
            ))}
 
            {ongkir === 0 && total > 0 && (
              <div style={{ background: '#E8F5E9', borderRadius: 8, padding: '8px 12px', fontSize: 12, color: '#2E7D32', fontWeight: 600, marginBottom: 12 }}>
                🎉 Kamu mendapat gratis ongkir!
              </div>
            )}
 
            <div style={{ borderTop: '2px solid #FFE4EF', paddingTop: 16, marginBottom: 20 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ fontSize: 15, fontWeight: 700, color: '#2D1B35' }}>Total</span>
                <span style={{ fontSize: 18, fontWeight: 700, color: '#E91E8C', fontFamily: "'Playfair Display', serif" }}>
                  {formatRp(grandTotal)}
                </span>
              </div>
            </div>
 
            <button
              onClick={() => navigate('/checkout')}
              style={{
                width: '100%', padding: '14px',
                background: 'linear-gradient(135deg, #FF6B9D, #E91E8C)',
                border: 'none', borderRadius: 12, color: 'white',
                fontSize: 15, fontWeight: 700, cursor: 'pointer',
                boxShadow: '0 4px 16px rgba(233,30,140,0.3)',
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
              }}
            >
              Checkout Sekarang <ChevronRight size={16} />
            </button>
 
            <Link to="/katalog" style={{ textDecoration: 'none' }}>
              <button style={{
                width: '100%', padding: '12px', background: '#FFF0F5',
                border: 'none', borderRadius: 12, color: '#E91E8C',
                fontSize: 13, fontWeight: 600, cursor: 'pointer', marginTop: 10,
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
              }}>
                <ShoppingBag size={14} /> Lanjut Belanja
              </button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
 
 