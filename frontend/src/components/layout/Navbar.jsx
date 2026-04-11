// FILE: src/components/layout/Navbar.jsx

import { useState, useRef, useEffect } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { ShoppingCart, Search, User, ChevronDown, Menu } from 'lucide-react'
import { useAuthStore } from '../../store/authStore'
import { useCartStore } from '../../store/cartStore'

export default function Navbar() {
  const [searchQuery, setSearchQuery]       = useState('')
  const [showDropdown, setShowDropdown]     = useState(false)
  const [showCatMenu, setShowCatMenu]       = useState(false)
  const navigate  = useNavigate()
  const location  = useLocation()
  const user      = useAuthStore(s => s.user)
  const logout    = useAuthStore(s => s.logout)
  const cartCount = useCartStore(s => s.count)
  const dropRef   = useRef(null)

  // Close user dropdown on outside click
  useEffect(() => {
    const handler = (e) => {
      if (dropRef.current && !dropRef.current.contains(e.target)) {
        setShowDropdown(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  const handleSearch = (e) => {
    e.preventDefault()
    if (searchQuery.trim()) {
      navigate(`/katalog?q=${encodeURIComponent(searchQuery.trim())}`)
      setSearchQuery('')
    }
  }

  const handleLogout = async () => {
    try { await import('../../api/auth').then(m => m.logout()) } catch {}
    logout()
    navigate('/')
    setShowDropdown(false)
  }

  const NAV_LINKS = [
    { label: 'Makeup',    href: '/katalog?kategori=makeup' },
    { label: 'Skincare',  href: '/katalog?kategori=skincare' },
    { label: 'Fragrance', href: '/katalog?kategori=fragrance' },
    { label: 'Body Care', href: '/katalog?kategori=body-care' },
    { label: 'Hair Care', href: '/katalog?kategori=hair-care' },
  ]

  // FIX 3: accurate active link check by comparing search params
  const isActiveLink = (href) => {
    try {
      return location.search === new URL(href, 'http://x').search
    } catch {
      return false
    }
  }

  return (
    <>
      {/* ── TOP BAR ──────────────────────────────────────────── */}
      <div style={{ background: 'linear-gradient(90deg, #FF6B9D 0%, #E91E8C 100%)', padding: '6px 0' }}>
        <div style={{ maxWidth: 1280, margin: '0 auto', padding: '0 24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <p style={{ color: 'white', fontSize: 12, fontWeight: 500, letterSpacing: '0.3px', margin: 0 }}>
            🎀 Gratis ongkir min. belanja Rp 99.000 — Gunakan kode: <strong>GLAMORA10</strong>
          </p>
          <div style={{ display: 'flex', gap: 20 }}>
            <Link to="/pesanan" style={{ color: 'rgba(255,255,255,0.9)', fontSize: 12, textDecoration: 'none' }}>Lacak Pesanan</Link>
            <Link to="/profil"  style={{ color: 'rgba(255,255,255,0.9)', fontSize: 12, textDecoration: 'none' }}>Bantuan</Link>
          </div>
        </div>
      </div>

      {/* ── MAIN NAVBAR ──────────────────────────────────────── */}
      <nav style={{
        background: 'white',
        boxShadow: '0 2px 20px rgba(233,30,140,0.08)',
        position: 'sticky', top: 0, zIndex: 100,
      }}>
        <div style={{ maxWidth: 1280, margin: '0 auto', padding: '0 24px' }}>

          {/* Row 1: Logo + Search + User */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 20, padding: '14px 0' }}>

            {/* Logo */}
            <Link to="/" style={{ textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
              <div style={{
                width: 40, height: 40, borderRadius: '50%',
                background: 'linear-gradient(135deg, #FF6B9D, #E91E8C)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>
                <span style={{ color: 'white', fontSize: 18 }}>✿</span>
              </div>
              <div>
                <p style={{ fontFamily: "'Playfair Display', serif", fontWeight: 700, fontSize: 20, color: '#2D1B35', lineHeight: 1, margin: 0 }}>GLAMORA</p>
                <p style={{ fontSize: 9, color: '#E91E8C', letterSpacing: '2px', fontWeight: 600, textTransform: 'uppercase', margin: 0 }}>beauty store</p>
              </div>
            </Link>

            {/* Search Bar */}
            <form onSubmit={handleSearch} style={{ flex: 1, maxWidth: 560, position: 'relative' }}>
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Search products..."
                style={{
                  width: '100%', padding: '11px 50px 11px 18px',
                  border: '2px solid #FFD6E8', borderRadius: 99,
                  fontSize: 14, fontFamily: "'DM Sans', sans-serif",
                  outline: 'none', background: '#FFF5F8',
                  transition: 'border-color 0.2s',
                  boxSizing: 'border-box',
                }}
                onFocus={e => e.target.style.borderColor = '#FF6B9D'}
                onBlur={e => e.target.style.borderColor = '#FFD6E8'}
              />
              <button type="submit" style={{
                position: 'absolute', right: 6, top: '50%', transform: 'translateY(-50%)',
                background: 'linear-gradient(135deg, #FF6B9D, #E91E8C)',
                border: 'none', borderRadius: 99, width: 36, height: 36,
                display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
              }}>
                <Search size={16} color="white" />
              </button>
            </form>

            {/* Right icons */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>

              {/* Cart */}
              <Link to="/keranjang" style={{ textDecoration: 'none', position: 'relative' }}>
                <button style={{
                  background: '#FFF0F5', border: 'none', borderRadius: 99,
                  width: 42, height: 42, display: 'flex', alignItems: 'center',
                  justifyContent: 'center', cursor: 'pointer', position: 'relative',
                }}>
                  <ShoppingCart size={20} color="#E91E8C" />
                  {cartCount > 0 && (
                    <span style={{
                      position: 'absolute', top: -2, right: -2,
                      background: '#FF3366', color: 'white',
                      fontSize: 10, fontWeight: 700, borderRadius: 99,
                      minWidth: 18, height: 18, display: 'flex',
                      alignItems: 'center', justifyContent: 'center',
                      padding: '0 4px',
                    }}>{cartCount}</span>
                  )}
                </button>
              </Link>

              {/* User */}
              {user ? (
                <div ref={dropRef} style={{ position: 'relative' }}>
                  <button
                    onClick={() => setShowDropdown(!showDropdown)}
                    style={{
                      display: 'flex', alignItems: 'center', gap: 8,
                      background: '#FFF0F5', border: 'none', borderRadius: 99,
                      padding: '8px 14px', cursor: 'pointer',
                    }}
                  >
                    <div style={{
                      width: 28, height: 28, borderRadius: '50%',
                      background: 'linear-gradient(135deg, #FF6B9D, #E91E8C)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      overflow: 'hidden',
                    }}>
                      {user.foto_profil
                        ? <img src={user.foto_profil} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        : <span style={{ color: 'white', fontSize: 13, fontWeight: 700 }}>{user.nama?.[0]?.toUpperCase()}</span>
                      }
                    </div>
                    <span style={{ fontSize: 13, fontWeight: 600, color: '#2D1B35', maxWidth: 80, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {user.nama?.split(' ')[0]}
                    </span>
                    <ChevronDown size={14} color="#8B7B8B" />
                  </button>

                  {showDropdown && (
                    <div style={{
                      position: 'absolute', right: 0, top: 'calc(100% + 8px)',
                      background: 'white', borderRadius: 14,
                      boxShadow: '0 8px 32px rgba(233,30,140,0.15)',
                      minWidth: 180, overflow: 'hidden', zIndex: 200,
                      border: '1px solid #FFE4EF',
                    }}>
                      {[
                        { label: '👤 Profil Saya',  href: '/profil' },
                        { label: '📦 Pesanan Saya', href: '/pesanan' },
                        { label: '🛒 Keranjang',    href: '/keranjang' },
                      ].map(item => (
                        <Link key={item.href} to={item.href}
                          onClick={() => setShowDropdown(false)}
                          style={{
                            display: 'block', padding: '12px 18px',
                            fontSize: 14, color: '#2D1B35', textDecoration: 'none',
                            borderBottom: '1px solid #FFF0F5',
                            transition: 'background 0.15s',
                          }}
                          // FIX 2: use currentTarget instead of target
                          onMouseEnter={e => e.currentTarget.style.background = '#FFF0F5'}
                          onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                        >
                          {item.label}
                        </Link>
                      ))}
                      <button onClick={handleLogout} style={{
                        width: '100%', padding: '12px 18px', textAlign: 'left',
                        fontSize: 14, color: '#E91E8C', fontWeight: 600,
                        background: 'none', border: 'none', cursor: 'pointer',
                      }}>
                        🚪 Keluar
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <Link to="/login" style={{ textDecoration: 'none' }}>
                  <button style={{
                    display: 'flex', alignItems: 'center', gap: 6,
                    background: 'linear-gradient(135deg, #FF6B9D, #E91E8C)',
                    border: 'none', borderRadius: 99, padding: '9px 18px',
                    color: 'white', fontSize: 13, fontWeight: 600, cursor: 'pointer',
                  }}>
                    <User size={15} /> Login
                  </button>
                </Link>
              )}
            </div>
          </div>

          {/* Row 2: Category bar */}
          <div style={{
            display: 'flex', alignItems: 'center', gap: 4,
            borderTop: '1px solid #FFE4EF',
          }}>
            {/* Categories dropdown */}
            <div
              style={{ position: 'relative' }}
              onMouseEnter={() => setShowCatMenu(true)}
              onMouseLeave={() => setShowCatMenu(false)}
            >
              {/* FIX 1: removed duplicate gap, kept gap: 8 only */}
              <button style={{
                display: 'flex', alignItems: 'center', gap: 8,
                background: 'linear-gradient(135deg, #FF6B9D, #E91E8C)',
                border: 'none', borderRadius: '0 0 12px 12px',
                padding: '10px 18px', color: 'white', fontSize: 13,
                fontWeight: 600, cursor: 'pointer',
              }}>
                <Menu size={16} /> Categories <ChevronDown size={14} />
              </button>

              {showCatMenu && (
                <div style={{
                  position: 'absolute', left: 0, top: '100%',
                  background: 'white', borderRadius: '0 12px 12px 12px',
                  boxShadow: '0 8px 32px rgba(0,0,0,0.12)',
                  minWidth: 200, zIndex: 200, overflow: 'hidden',
                  border: '1px solid #FFE4EF',
                }}>
                  {NAV_LINKS.map(link => (
                    <Link key={link.href} to={link.href}
                      onClick={() => setShowCatMenu(false)}
                      style={{
                        display: 'flex', alignItems: 'center', gap: 10,
                        padding: '11px 18px', fontSize: 14, color: '#2D1B35',
                        textDecoration: 'none', borderBottom: '1px solid #FFF0F5',
                        transition: 'all 0.15s',
                      }}
                      // FIX 2: use currentTarget instead of target
                      onMouseEnter={e => { e.currentTarget.style.background = '#FFF0F5'; e.currentTarget.style.paddingLeft = '24px' }}
                      onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.paddingLeft = '18px' }}
                    >
                      <span style={{
                        width: 6, height: 6, borderRadius: '50%',
                        background: '#FF6B9D', flexShrink: 0,
                      }} />
                      {link.label}
                    </Link>
                  ))}
                </div>
              )}
            </div>

            {/* Nav links */}
            {NAV_LINKS.map(link => (
              <Link key={link.href} to={link.href}
                style={{
                  padding: '10px 16px', fontSize: 13, fontWeight: 500,
                  // FIX 3: accurate active check
                  color: isActiveLink(link.href) ? '#E91E8C' : '#2D1B35',
                  textDecoration: 'none',
                  borderBottom: isActiveLink(link.href) ? '2px solid #E91E8C' : '2px solid transparent',
                  transition: 'color 0.2s',
                  whiteSpace: 'nowrap',
                }}
                onMouseEnter={e => e.currentTarget.style.color = '#E91E8C'}
                onMouseLeave={e => e.currentTarget.style.color = isActiveLink(link.href) ? '#E91E8C' : '#2D1B35'}
              >
                {link.label}
              </Link>
            ))}
          </div>

        </div>
      </nav>
    </>
  )
}