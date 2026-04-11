// FILE: src/pages/ProductDetailPage.jsx

import { useState } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ShoppingCart, Heart, Star, ChevronRight, Minus, Plus, Share2, Shield, Truck, RotateCcw } from 'lucide-react'
import { getProdukDetail } from '../api/produk'
import { useCartStore } from '../store/cartStore'
import { useAuthStore } from '../store/authStore'
import ProductCard from '../components/ProductCard'
import toast from 'react-hot-toast'

const formatRp = (n) => 'Rp ' + Number(n).toLocaleString('id-ID')

export default function ProductDetailPage() {
  const { slug }  = useParams()
  const navigate  = useNavigate()
  const addItem   = useCartStore(s => s.addItem)
  const isLogin   = useAuthStore(s => s.isLoggedIn())

  const [selectedPhoto, setSelectedPhoto] = useState(0)
  const [selectedShade, setSelectedShade] = useState(null)
  const [qty, setQty]                     = useState(1)
  const [activeTab, setActiveTab]         = useState('deskripsi')

  const { data, isLoading, error } = useQuery({
    queryKey: ['produk-detail', slug],
    queryFn:  () => getProdukDetail(slug),
  })

  if (isLoading) return (
    <div style={{ maxWidth: 1280, margin: '0 auto', padding: '40px 24px' }}>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 40 }}>
        <div>
          <div className="skeleton" style={{ height: 440, borderRadius: 16 }} />
          <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
            {[...Array(4)].map((_, i) => <div key={i} className="skeleton" style={{ width: 76, height: 76, borderRadius: 10 }} />)}
          </div>
        </div>
        <div>
          <div className="skeleton" style={{ height: 28, width: '70%', marginBottom: 12 }} />
          <div className="skeleton" style={{ height: 20, width: '40%', marginBottom: 20 }} />
          <div className="skeleton" style={{ height: 36, width: '50%', marginBottom: 30 }} />
          <div className="skeleton" style={{ height: 120, marginBottom: 20 }} />
          <div className="skeleton" style={{ height: 52, borderRadius: 99 }} />
        </div>
      </div>
    </div>
  )

  if (error) return (
    <div style={{ textAlign: 'center', padding: '80px 24px' }}>
      <p style={{ fontSize: 18, color: '#8B7B8B' }}>Produk tidak ditemukan 😢</p>
      <Link to="/katalog" className="btn-pink" style={{ marginTop: 20, display: 'inline-block', textDecoration: 'none' }}>Kembali ke Katalog</Link>
    </div>
  )

  const produk  = data?.produk
  const serupa  = data?.serupa || []
  const fotos   = produk?.foto_produk || []
  const shades  = produk?.shade_produk || []
  const ulasan  = produk?.ulasan || []

  const diskon = produk?.harga_coret && produk.harga_coret > produk.harga
    ? Math.round(((produk.harga_coret - produk.harga) / produk.harga_coret) * 100)
    : produk?.diskon_persen || 0

  const mainPhoto = fotos[selectedPhoto]?.url_foto || produk?.foto_utama

  const handleAddCart = () => {
    if (!isLogin) { navigate('/login'); return }
    if (shades.length > 0 && !selectedShade) {
      toast.error('Pilih shade terlebih dahulu!'); return
    }
    addItem(produk, selectedShade, qty)
    toast.success(`${produk.nama_produk} ditambahkan! 🛒`)
  }

  const handleBuyNow = () => {
    if (!isLogin) { navigate('/login'); return }
    if (shades.length > 0 && !selectedShade) {
      toast.error('Pilih shade terlebih dahulu!'); return
    }
    addItem(produk, selectedShade, qty)
    navigate('/keranjang')
  }

  // Rating breakdown
  const ratingCount = ulasan.length || produk?.total_ulasan || 0
  const avgRating   = Number(produk?.rating || 0)

  return (
    <div style={{ background: '#FFF8FB', minHeight: '100vh' }}>
      <div style={{ maxWidth: 1280, margin: '0 auto', padding: '28px 24px' }}>

        {/* Breadcrumb */}
        <div style={{ marginBottom: 24, fontSize: 13, color: '#8B7B8B', display: 'flex', alignItems: 'center', gap: 6 }}>
          <Link to="/" style={{ color: '#E91E8C', textDecoration: 'none' }}>Home</Link>
          <ChevronRight size={13} />
          <Link to="/katalog" style={{ color: '#E91E8C', textDecoration: 'none' }}>Katalog</Link>
          <ChevronRight size={13} />
          {produk?.kategori && (
            <>
              <Link to={`/katalog?kategori=${produk.kategori.slug}`} style={{ color: '#E91E8C', textDecoration: 'none' }}>
                {produk.kategori.nama_kategori}
              </Link>
              <ChevronRight size={13} />
            </>
          )}
          <span style={{ color: '#2D1B35', fontWeight: 500 }}>{produk?.nama_produk}</span>
        </div>

        {/* ── MAIN PRODUCT AREA ─────────────────────────────── */}
        <div style={{
          display: 'grid', gridTemplateColumns: '1fr 1.1fr', gap: 40,
          background: 'white', borderRadius: 20, padding: 32,
          boxShadow: '0 4px 24px rgba(233,30,140,0.07)',
          marginBottom: 32,
        }}>

          {/* LEFT: Photo Gallery */}
          <div>
            {/* Main Photo */}
            <div style={{
              height: 420, borderRadius: 16, overflow: 'hidden',
              background: 'linear-gradient(135deg, #FFF0F5, #FFE4EF)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              marginBottom: 14, position: 'relative',
            }}>
              {diskon > 0 && (
                <div style={{
                  position: 'absolute', top: 16, left: 16,
                  background: '#FF3366', color: 'white',
                  fontWeight: 700, fontSize: 13, padding: '6px 12px', borderRadius: 8,
                }}>-{diskon}%</div>
              )}
              <button style={{
                position: 'absolute', top: 16, right: 16,
                width: 38, height: 38, borderRadius: '50%',
                background: 'white', border: 'none', cursor: 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                boxShadow: '0 2px 10px rgba(0,0,0,0.1)',
              }}>
                <Heart size={18} color="#FF6B9D" />
              </button>

              {mainPhoto ? (
                <img
                  src={`/storage/${mainPhoto}`}
                  alt={produk?.nama_produk}
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  onError={e => { e.target.src = `https://placehold.co/500x420/FFE4EF/E91E8C?text=Glamora` }}
                />
              ) : (
                <span style={{ fontSize: 80 }}>✿</span>
              )}
            </div>

            {/* Thumbnails */}
            {fotos.length > 1 && (
              <div style={{ display: 'flex', gap: 10, overflowX: 'auto', paddingBottom: 4 }}>
                {fotos.map((foto, i) => (
                  <div key={i}
                    onClick={() => setSelectedPhoto(i)}
                    style={{
                      width: 76, height: 76, flexShrink: 0, borderRadius: 10,
                      overflow: 'hidden', cursor: 'pointer',
                      border: `2.5px solid ${selectedPhoto === i ? '#E91E8C' : '#FFE4EF'}`,
                      transition: 'border-color 0.15s',
                    }}
                  >
                    <img src={`/storage/${foto.url_foto}`} alt=""
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      onError={e => { e.target.src = `https://placehold.co/76x76/FFE4EF/E91E8C?text=✿` }}
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* RIGHT: Product Info */}
          <div>
            {/* Brand */}
            <p style={{ fontSize: 11, fontWeight: 700, color: '#E91E8C', textTransform: 'uppercase', letterSpacing: '1px', marginBottom: 8 }}>
              {produk?.brand?.nama_brand}
            </p>

            {/* Nama */}
            <h1 style={{
              fontFamily: "'Playfair Display', serif",
              fontSize: 26, fontWeight: 700, color: '#2D1B35',
              lineHeight: 1.3, marginBottom: 14,
            }}>
              {produk?.nama_produk}
            </h1>

            {/* Rating */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 18 }}>
              <div style={{ display: 'flex', gap: 2 }}>
                {[1,2,3,4,5].map(i => (
                  <Star key={i} size={16}
                    fill={i <= Math.round(avgRating) ? '#FFC107' : 'none'}
                    color={i <= Math.round(avgRating) ? '#FFC107' : '#DDD'}
                  />
                ))}
              </div>
              <span style={{ fontSize: 14, fontWeight: 600, color: '#2D1B35' }}>{avgRating.toFixed(1)}</span>
              <span style={{ color: '#8B7B8B', fontSize: 13 }}>({ratingCount} ulasan)</span>
              <span style={{ color: '#8B7B8B', fontSize: 13 }}>· {produk?.total_terjual || 0} terjual</span>
            </div>

            {/* Harga */}
            <div style={{
              background: '#FFF0F5', borderRadius: 12, padding: '14px 18px', marginBottom: 24,
              display: 'flex', alignItems: 'center', gap: 16,
            }}>
              <p style={{ fontFamily: "'Playfair Display', serif", fontSize: 30, fontWeight: 700, color: '#E91E8C' }}>
                {formatRp(produk?.harga)}
              </p>
              {produk?.harga_coret && produk.harga_coret > produk.harga && (
                <>
                  <p style={{ fontSize: 16, color: '#8B7B8B', textDecoration: 'line-through' }}>
                    {formatRp(produk.harga_coret)}
                  </p>
                  <span style={{
                    background: '#FF3366', color: 'white',
                    fontSize: 13, fontWeight: 700, padding: '4px 10px', borderRadius: 8,
                  }}>Hemat {diskon}%</span>
                </>
              )}
            </div>

            {/* Shade Picker */}
            {shades.length > 0 && (
              <div style={{ marginBottom: 24 }}>
                <p style={{ fontSize: 13, fontWeight: 700, color: '#2D1B35', marginBottom: 10 }}>
                  Shade: <span style={{ color: '#E91E8C', fontWeight: 600 }}>{selectedShade?.nama_shade || 'Pilih shade'}</span>
                </p>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  {shades.map(shade => (
                    <button key={shade.id_shade}
                      onClick={() => setSelectedShade(selectedShade?.id_shade === shade.id_shade ? null : shade)}
                      style={{
                        display: 'flex', alignItems: 'center', gap: 8,
                        padding: '8px 14px', borderRadius: 99,
                        border: `2px solid ${selectedShade?.id_shade === shade.id_shade ? '#E91E8C' : '#FFD6E8'}`,
                        background: selectedShade?.id_shade === shade.id_shade ? '#FFF0F5' : 'white',
                        cursor: 'pointer', transition: 'all 0.15s',
                      }}
                    >
                      {shade.kode_warna && (
                        <div style={{
                          width: 18, height: 18, borderRadius: '50%',
                          background: shade.kode_warna, border: '2px solid rgba(0,0,0,0.1)',
                          flexShrink: 0,
                        }} />
                      )}
                      <span style={{ fontSize: 12, fontWeight: 600, color: '#2D1B35' }}>{shade.nama_shade}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Qty */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 28 }}>
              <p style={{ fontSize: 13, fontWeight: 700, color: '#2D1B35' }}>Jumlah:</p>
              <div style={{ display: 'flex', alignItems: 'center', border: '2px solid #FFD6E8', borderRadius: 99, overflow: 'hidden' }}>
                <button
                  onClick={() => setQty(q => Math.max(1, q - 1))}
                  style={{ width: 38, height: 38, border: 'none', background: '#FFF0F5', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                >
                  <Minus size={14} color="#E91E8C" />
                </button>
                <span style={{ width: 44, textAlign: 'center', fontSize: 15, fontWeight: 700, color: '#2D1B35' }}>{qty}</span>
                <button
                  onClick={() => setQty(q => Math.min(produk?.stok || 99, q + 1))}
                  style={{ width: 38, height: 38, border: 'none', background: '#FFF0F5', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                >
                  <Plus size={14} color="#E91E8C" />
                </button>
              </div>
              <span style={{ fontSize: 13, color: '#8B7B8B' }}>Stok: {produk?.stok || 0}</span>
            </div>

            {/* CTA Buttons */}
            <div style={{ display: 'flex', gap: 12, marginBottom: 28 }}>
              <button onClick={handleAddCart} style={{
                flex: 1, padding: '14px 0',
                background: '#FFF0F5', border: '2px solid #FF6B9D',
                borderRadius: 99, color: '#E91E8C', fontSize: 14, fontWeight: 700,
                cursor: 'pointer', display: 'flex', alignItems: 'center',
                justifyContent: 'center', gap: 8, transition: 'all 0.2s',
              }}
                onMouseEnter={e => e.currentTarget.style.background = '#FFD6E8'}
                onMouseLeave={e => e.currentTarget.style.background = '#FFF0F5'}
              >
                <ShoppingCart size={16} /> Keranjang
              </button>
              <button onClick={handleBuyNow} style={{
                flex: 1.5, padding: '14px 0',
                background: 'linear-gradient(135deg, #FF6B9D, #E91E8C)',
                border: 'none', borderRadius: 99,
                color: 'white', fontSize: 14, fontWeight: 700,
                cursor: 'pointer', boxShadow: '0 4px 16px rgba(233,30,140,0.35)',
                transition: 'all 0.2s',
              }}
                onMouseEnter={e => e.currentTarget.style.opacity = '0.9'}
                onMouseLeave={e => e.currentTarget.style.opacity = '1'}
              >
                Beli Sekarang
              </button>
            </div>

            {/* Jaminan */}
            <div style={{ display: 'flex', gap: 16, padding: '16px', background: '#FFF8FB', borderRadius: 12, border: '1px solid #FFE4EF' }}>
              {[
                { icon: <Shield size={16} color="#00C897" />, text: '100% Original' },
                { icon: <Truck size={16} color="#FF6B9D" />,  text: 'Gratis Ongkir' },
                { icon: <RotateCcw size={16} color="#4FC3F7" />, text: '7 Hari Return' },
              ].map((item, i) => (
                <div key={i} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5, textAlign: 'center' }}>
                  {item.icon}
                  <span style={{ fontSize: 11, fontWeight: 600, color: '#2D1B35' }}>{item.text}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* ── TABS: Deskripsi / Ulasan ───────────────────────── */}
        <div style={{
          background: 'white', borderRadius: 20, padding: 32,
          boxShadow: '0 4px 24px rgba(233,30,140,0.07)', marginBottom: 32,
        }}>
          {/* Tab bar */}
          <div style={{ display: 'flex', gap: 0, borderBottom: '2px solid #FFE4EF', marginBottom: 28 }}>
            {['deskripsi', 'ulasan'].map(tab => (
              <button key={tab}
                onClick={() => setActiveTab(tab)}
                style={{
                  padding: '12px 28px', border: 'none', background: 'none', cursor: 'pointer',
                  fontSize: 14, fontWeight: 700, textTransform: 'capitalize',
                  color: activeTab === tab ? '#E91E8C' : '#8B7B8B',
                  borderBottom: activeTab === tab ? '2px solid #E91E8C' : '2px solid transparent',
                  marginBottom: -2, transition: 'color 0.15s',
                }}
              >
                {tab === 'ulasan' ? `Ulasan (${ratingCount})` : 'Deskripsi'}
              </button>
            ))}
          </div>

          {activeTab === 'deskripsi' ? (
            <p style={{ fontSize: 14, color: '#2D1B35', lineHeight: 1.8, whiteSpace: 'pre-line' }}>
              {produk?.deskripsi || 'Belum ada deskripsi produk.'}
            </p>
          ) : (
            <div>
              {/* Rating summary */}
              <div style={{ display: 'flex', gap: 32, marginBottom: 32, padding: '24px', background: '#FFF8FB', borderRadius: 14 }}>
                <div style={{ textAlign: 'center' }}>
                  <p style={{ fontFamily: "'Playfair Display', serif", fontSize: 52, fontWeight: 700, color: '#E91E8C', lineHeight: 1 }}>
                    {avgRating.toFixed(1)}
                  </p>
                  <div style={{ display: 'flex', gap: 3, justifyContent: 'center', margin: '8px 0' }}>
                    {[1,2,3,4,5].map(i => (
                      <Star key={i} size={16}
                        fill={i <= Math.round(avgRating) ? '#FFC107' : 'none'}
                        color={i <= Math.round(avgRating) ? '#FFC107' : '#DDD'}
                      />
                    ))}
                  </div>
                  <p style={{ fontSize: 12, color: '#8B7B8B' }}>{ratingCount} ulasan</p>
                </div>
                <div style={{ flex: 1 }}>
                  {[5,4,3,2,1].map(r => {
                    const count  = ulasan.filter(u => u.rating === r).length
                    const pct    = ratingCount ? Math.round((count / ratingCount) * 100) : 0
                    return (
                      <div key={r} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                        <span style={{ fontSize: 12, color: '#2D1B35', width: 12 }}>{r}</span>
                        <span style={{ color: '#FFC107', fontSize: 13 }}>★</span>
                        <div style={{ flex: 1, height: 8, background: '#FFE4EF', borderRadius: 99, overflow: 'hidden' }}>
                          <div style={{ width: `${pct}%`, height: '100%', background: '#FF6B9D', borderRadius: 99 }} />
                        </div>
                        <span style={{ fontSize: 11, color: '#8B7B8B', width: 30 }}>{pct}%</span>
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* Review list */}
              {ulasan.length === 0 ? (
                <p style={{ textAlign: 'center', color: '#8B7B8B', padding: '32px 0', fontSize: 14 }}>
                  Belum ada ulasan. Jadilah yang pertama! ✨
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                  {ulasan.map(u => (
                    <div key={u.id_ulasan} style={{
                      padding: '18px 0', borderBottom: '1px solid #FFF0F5',
                    }}>
                      <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                        <div style={{
                          width: 38, height: 38, borderRadius: '50%', flexShrink: 0,
                          background: 'linear-gradient(135deg, #FF6B9D, #E91E8C)',
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          color: 'white', fontWeight: 700, fontSize: 16,
                        }}>
                          {u.pengguna?.nama?.[0]?.toUpperCase() || '?'}
                        </div>
                        <div style={{ flex: 1 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
                            <p style={{ fontSize: 13, fontWeight: 600, color: '#2D1B35' }}>{u.pengguna?.nama || 'Anonim'}</p>
                            <div style={{ display: 'flex', gap: 2 }}>
                              {[1,2,3,4,5].map(i => (
                                <span key={i} style={{ color: i <= u.rating ? '#FFC107' : '#DDD', fontSize: 12 }}>★</span>
                              ))}
                            </div>
                          </div>
                          <p style={{ fontSize: 13, color: '#4A3A4A', lineHeight: 1.6 }}>{u.komentar}</p>
                          <p style={{ fontSize: 11, color: '#8B7B8B', marginTop: 6 }}>
                            {new Date(u.CreatedDate).toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' })}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* ── PRODUK SERUPA ──────────────────────────────────── */}
        {serupa.length > 0 && (
          <div style={{
            background: 'white', borderRadius: 20, padding: 32,
            boxShadow: '0 4px 24px rgba(233,30,140,0.07)',
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
              <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: 20, fontWeight: 700, color: '#2D1B35' }}>
                Produk Serupa
              </h2>
              <Link to={`/katalog?kategori=${produk?.kategori?.slug}`}
                style={{ color: '#E91E8C', fontSize: 13, fontWeight: 600, textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 4 }}
              >
                Lihat Semua <ChevronRight size={14} />
              </Link>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))', gap: 18 }}>
              {serupa.slice(0, 6).map(p => (
                <ProductCard key={p.id_produk} produk={p} />
              ))}
            </div>
          </div>
        )}

      </div>
    </div>
  )
}