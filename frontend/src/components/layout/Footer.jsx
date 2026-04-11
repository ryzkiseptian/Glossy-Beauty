// FILE: src/components/layout/Footer.jsx

import { Link } from 'react-router-dom'

export default function Footer() {
  return (
    <footer style={{ background: '#2D1B35', color: 'white', marginTop: 60 }}>
      {/* Top */}
      <div style={{ maxWidth: 1280, margin: '0 auto', padding: '48px 24px 32px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 40 }}>

        {/* Brand */}
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
            <div style={{ width: 42, height: 42, borderRadius: '50%', background: 'linear-gradient(135deg, #FF6B9D, #E91E8C)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <span style={{ color: 'white', fontSize: 20 }}>✿</span>
            </div>
            <div>
              <p style={{ fontFamily: "'Playfair Display', serif", fontWeight: 700, fontSize: 20, lineHeight: 1 }}>GLAMORA</p>
              <p style={{ fontSize: 9, color: '#FF6B9D', letterSpacing: '2px', fontWeight: 600, textTransform: 'uppercase' }}>beauty store</p>
            </div>
          </div>
          <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.6)', lineHeight: 1.7, maxWidth: 240 }}>
            Temukan kecantikan terbaik kamu bersama Glamora. Produk original 100%, pengiriman cepat ke seluruh Indonesia.
          </p>
          <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
            {['📘', '📸', '🐦', '▶️'].map((icon, i) => (
              <button key={i} style={{
                width: 36, height: 36, borderRadius: '50%',
                background: 'rgba(255,255,255,0.1)', border: 'none',
                cursor: 'pointer', fontSize: 16, display: 'flex',
                alignItems: 'center', justifyContent: 'center',
                transition: 'background 0.2s',
              }}
                onMouseEnter={e => e.currentTarget.style.background = '#E91E8C'}
                onMouseLeave={e => e.currentTarget.style.background = 'rgba(255,255,255,0.1)'}
              >{icon}</button>
            ))}
          </div>
        </div>

        {/* Links */}
        <div>
          <p style={{ fontWeight: 700, fontSize: 14, marginBottom: 16, color: '#FF6B9D', letterSpacing: '0.5px' }}>KATEGORI</p>
          {['Makeup', 'Skincare', 'Fragrance', 'Body Care', 'Hair Care'].map(cat => (
            <Link key={cat} to={`/katalog?kategori=${cat.toLowerCase().replace(' ', '-')}`}
              style={{ display: 'block', color: 'rgba(255,255,255,0.65)', fontSize: 13, textDecoration: 'none', marginBottom: 10, transition: 'color 0.2s' }}
              onMouseEnter={e => e.currentTarget.style.color = '#FF6B9D'}
              onMouseLeave={e => e.currentTarget.style.color = 'rgba(255,255,255,0.65)'}
            >
              {cat}
            </Link>
          ))}
        </div>

        <div>
          <p style={{ fontWeight: 700, fontSize: 14, marginBottom: 16, color: '#FF6B9D', letterSpacing: '0.5px' }}>INFORMASI</p>
          {['Tentang Kami', 'Blog Kecantikan', 'Flash Sale', 'Produk Terbaru', 'Cara Belanja'].map(item => (
            <Link key={item} to="#"
              style={{ display: 'block', color: 'rgba(255,255,255,0.65)', fontSize: 13, textDecoration: 'none', marginBottom: 10, transition: 'color 0.2s' }}
              onMouseEnter={e => e.currentTarget.style.color = '#FF6B9D'}
              onMouseLeave={e => e.currentTarget.style.color = 'rgba(255,255,255,0.65)'}
            >
              {item}
            </Link>
          ))}
        </div>

        <div>
          <p style={{ fontWeight: 700, fontSize: 14, marginBottom: 16, color: '#FF6B9D', letterSpacing: '0.5px' }}>BANTUAN</p>
          {['Hubungi Kami', 'FAQ', 'Kebijakan Pengembalian', 'Syarat & Ketentuan', 'Kebijakan Privasi'].map(item => (
            <Link key={item} to="#"
              style={{ display: 'block', color: 'rgba(255,255,255,0.65)', fontSize: 13, textDecoration: 'none', marginBottom: 10, transition: 'color 0.2s' }}
              onMouseEnter={e => e.currentTarget.style.color = '#FF6B9D'}
              onMouseLeave={e => e.currentTarget.style.color = 'rgba(255,255,255,0.65)'}
            >
              {item}
            </Link>
          ))}
        </div>
      </div>

      {/* Payment methods */}
      <div style={{ borderTop: '1px solid rgba(255,255,255,0.1)', maxWidth: 1280, margin: '0 auto', padding: '20px 24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span style={{ fontSize: 12, color: 'rgba(255,255,255,0.5)', marginRight: 4 }}>Pembayaran:</span>
          {['Transfer', 'Midtrans', 'GoPay', 'OVO', 'ShopeePay', 'COD'].map(p => (
            <span key={p} style={{
              background: 'rgba(255,255,255,0.12)', borderRadius: 6,
              padding: '4px 10px', fontSize: 11, fontWeight: 600, color: 'rgba(255,255,255,0.8)',
            }}>{p}</span>
          ))}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span style={{ fontSize: 12, color: 'rgba(255,255,255,0.5)', marginRight: 4 }}>Pengiriman:</span>
          {['JNE', 'J&T', 'SiCepat', 'Shopee Express'].map(p => (
            <span key={p} style={{
              background: 'rgba(255,255,255,0.12)', borderRadius: 6,
              padding: '4px 10px', fontSize: 11, fontWeight: 600, color: 'rgba(255,255,255,0.8)',
            }}>{p}</span>
          ))}
        </div>
      </div>

      {/* Bottom bar */}
      <div style={{ borderTop: '1px solid rgba(255,255,255,0.08)', padding: '16px 24px', textAlign: 'center' }}>
        <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.4)' }}>
          © 2024 Glamora Beauty Store. All rights reserved. Made with 💕
        </p>
      </div>
    </footer>
  )
}


