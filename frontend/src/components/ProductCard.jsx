// FILE: src/components/ProductCard.jsx

import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ShoppingCart, Heart, Star } from 'lucide-react'
import { useCartStore } from '../store/cartStore'
import { useAuthStore } from '../store/authStore'
import toast from 'react-hot-toast'

const formatRp = (n) => 'Rp ' + Number(n).toLocaleString('id-ID')

export default function ProductCard({ produk }) {
  const [wished, setWished] = useState(false)
  const [adding, setAdding] = useState(false)
  const addItem  = useCartStore(s => s.addItem)
  const isLogin  = useAuthStore(s => s.isLoggedIn?.() ?? !!useAuthStore.getState().user)

  if (!produk) return null

  const {
    slug,
    nama_produk,
    harga,
    harga_coret,
    diskon_persen,
    rating,
    total_ulasan,
    total_terjual,
    stok,
    foto_utama,
    foto_produk,
    brand,
    shade_produk,
    badge,         // opsional: 'Best', 'New', 'Hot'
  } = produk

  // Hitung diskon
  const diskon = harga_coret && harga_coret > harga
    ? Math.round(((harga_coret - harga) / harga_coret) * 100)
    : diskon_persen || 0

  // Foto utama
  const fotoUrl = foto_produk?.[0]?.url_foto || foto_utama

  const avgRating = Number(rating || 0)
  const hasShades = shade_produk?.length > 0

  const handleAddCart = (e) => {
    e.preventDefault()
    e.stopPropagation()
    if (!isLogin) { toast.error('Login dulu yuk! 🔐'); return }
    if (hasShades) { toast('Pilih shade di halaman produk ✨'); return }
    setAdding(true)
    addItem(produk, null, 1)
    toast.success(`${nama_produk} ditambahkan! 🛒`)
    setTimeout(() => setAdding(false), 800)
  }

  const handleWish = (e) => {
    e.preventDefault()
    e.stopPropagation()
    setWished(w => !w)
    toast(wished ? 'Dihapus dari wishlist' : 'Ditambahkan ke wishlist ♥', {
      icon: wished ? '💔' : '❤️',
    })
  }

  return (
    <Link
      to={`/produk/${slug}`}
      style={{ textDecoration: 'none', display: 'block' }}
    >
      <div
        style={{
          background: 'white',
          borderRadius: 16,
          overflow: 'hidden',
          border: '1.5px solid #FFE4EF',
          transition: 'transform 0.2s, box-shadow 0.2s',
          cursor: 'pointer',
          position: 'relative',
        }}
        onMouseEnter={e => {
          e.currentTarget.style.transform = 'translateY(-4px)'
          e.currentTarget.style.boxShadow = '0 12px 32px rgba(233,30,140,0.14)'
        }}
        onMouseLeave={e => {
          e.currentTarget.style.transform = 'translateY(0)'
          e.currentTarget.style.boxShadow = 'none'
        }}
      >
        {/* ── IMAGE AREA ── */}
        <div style={{
          position: 'relative',
          height: 190,
          background: 'linear-gradient(135deg, #FFF0F5, #FFE4EF)',
          overflow: 'hidden',
        }}>
          {/* Foto produk */}
          {fotoUrl ? (
            <img
              src={`/storage/${fotoUrl}`}
              alt={nama_produk}
              style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
              onError={e => {
                e.target.src = `https://placehold.co/220x190/FFE4EF/E91E8C?text=✿`
              }}
            />
          ) : (
            <div style={{
              width: '100%', height: '100%',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 52, color: '#FFB6C1',
            }}>
              ✿
            </div>
          )}

          {/* Diskon badge */}
          {diskon > 0 && (
            <div style={{
              position: 'absolute', top: 10, left: 10,
              background: '#FF3366', color: 'white',
              fontSize: 11, fontWeight: 700,
              padding: '3px 8px', borderRadius: 6,
            }}>
              -{diskon}%
            </div>
          )}

          {/* Label badge (Best/New/Hot) */}
          {badge && (
            <div style={{
              position: 'absolute', top: 10, left: diskon > 0 ? 60 : 10,
              background: badge === 'New' ? '#00C897'
                        : badge === 'Hot' ? '#FF5722'
                        : '#FF9800',
              color: 'white',
              fontSize: 10, fontWeight: 700,
              padding: '3px 8px', borderRadius: 6,
            }}>
              {badge}
            </div>
          )}

          {/* Stok habis overlay */}
          {stok === 0 && (
            <div style={{
              position: 'absolute', inset: 0,
              background: 'rgba(0,0,0,0.45)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <span style={{
                background: 'white', color: '#E91E8C',
                fontSize: 12, fontWeight: 700,
                padding: '6px 14px', borderRadius: 99,
              }}>
                Stok Habis
              </span>
            </div>
          )}

          {/* Wishlist button */}
          <button
            onClick={handleWish}
            style={{
              position: 'absolute', top: 10, right: 10,
              width: 32, height: 32, borderRadius: '50%',
              background: wished ? '#FFF0F5' : 'rgba(255,255,255,0.85)',
              border: `1.5px solid ${wished ? '#E91E8C' : 'transparent'}`,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              cursor: 'pointer', boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
              transition: 'all 0.2s',
            }}
          >
            <Heart
              size={15}
              fill={wished ? '#E91E8C' : 'none'}
              color={wished ? '#E91E8C' : '#8B7B8B'}
            />
          </button>
        </div>

        {/* ── INFO AREA ── */}
        <div style={{ padding: '12px 14px 14px' }}>

          {/* Brand */}
          {brand?.nama_brand && (
            <p style={{
              fontSize: 10, fontWeight: 700, color: '#FF6B9D',
              textTransform: 'uppercase', letterSpacing: '0.5px',
              marginBottom: 4,
            }}>
              {brand.nama_brand}
            </p>
          )}

          {/* Nama produk */}
          <p style={{
            fontSize: 13, fontWeight: 600, color: '#2D1B35',
            marginBottom: 6, lineHeight: 1.4,
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
          }}>
            {nama_produk}
          </p>

          {/* Rating */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginBottom: 8 }}>
            <div style={{ display: 'flex', gap: 1 }}>
              {[1, 2, 3, 4, 5].map(i => (
                <Star
                  key={i}
                  size={11}
                  fill={i <= Math.round(avgRating) ? '#FFC107' : 'none'}
                  color={i <= Math.round(avgRating) ? '#FFC107' : '#DDD'}
                />
              ))}
            </div>
            <span style={{ fontSize: 11, fontWeight: 600, color: '#2D1B35' }}>
              {avgRating > 0 ? avgRating.toFixed(1) : '—'}
            </span>
            {total_ulasan > 0 && (
              <span style={{ fontSize: 10, color: '#8B7B8B' }}>
                ({total_ulasan > 999 ? (total_ulasan / 1000).toFixed(1) + 'k' : total_ulasan})
              </span>
            )}
            {total_terjual > 0 && (
              <span style={{ fontSize: 10, color: '#8B7B8B', marginLeft: 2 }}>
                · {total_terjual > 999 ? (total_terjual / 1000).toFixed(1) + 'k' : total_terjual} terjual
              </span>
            )}
          </div>

          {/* Harga */}
          <div style={{ marginBottom: 10 }}>
            <p style={{
              fontSize: 15, fontWeight: 700, color: '#E91E8C',
              fontFamily: "'Playfair Display', serif",
              lineHeight: 1.2,
            }}>
              {formatRp(harga)}
            </p>
            {harga_coret && harga_coret > harga && (
              <p style={{ fontSize: 11, color: '#8B7B8B', textDecoration: 'line-through', marginTop: 1 }}>
                {formatRp(harga_coret)}
              </p>
            )}
          </div>

          {/* Shade preview dots */}
          {hasShades && (
            <div style={{ display: 'flex', gap: 4, marginBottom: 10, flexWrap: 'wrap' }}>
              {shade_produk.slice(0, 6).map(s => (
                <div
                  key={s.id_shade}
                  title={s.nama_shade}
                  style={{
                    width: 14, height: 14, borderRadius: '50%',
                    background: s.kode_warna || '#ccc',
                    border: '1.5px solid rgba(0,0,0,0.1)',
                  }}
                />
              ))}
              {shade_produk.length > 6 && (
                <span style={{ fontSize: 10, color: '#8B7B8B', lineHeight: '14px' }}>
                  +{shade_produk.length - 6}
                </span>
              )}
            </div>
          )}

          {/* Add to cart button */}
          <button
            onClick={handleAddCart}
            disabled={stok === 0}
            style={{
              width: '100%',
              padding: '9px 0',
              background: stok === 0
                ? '#F0E0E6'
                : adding
                  ? 'linear-gradient(135deg, #FF6B9D, #E91E8C)'
                  : '#FFF0F5',
              border: stok === 0 ? 'none' : '1.5px solid #FF6B9D',
              borderRadius: 99,
              color: stok === 0 ? '#C4A0AA' : '#E91E8C',
              fontSize: 12, fontWeight: 700,
              cursor: stok === 0 ? 'not-allowed' : 'pointer',
              display: 'flex', alignItems: 'center',
              justifyContent: 'center', gap: 6,
              transition: 'all 0.2s',
            }}
            onMouseEnter={e => {
              if (stok > 0) {
                e.currentTarget.style.background = 'linear-gradient(135deg, #FF6B9D, #E91E8C)'
                e.currentTarget.style.color = 'white'
              }
            }}
            onMouseLeave={e => {
              if (stok > 0 && !adding) {
                e.currentTarget.style.background = '#FFF0F5'
                e.currentTarget.style.color = '#E91E8C'
              }
            }}
          >
            <ShoppingCart size={13} />
            {stok === 0 ? 'Habis' : adding ? 'Ditambahkan ✓' : 'Add to Cart'}
          </button>
        </div>
      </div>
    </Link>
  )
}