// FILE: src/pages/CatalogPage.jsx

import { useState, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Search, SlidersHorizontal, ChevronDown, X, Grid2X2, List } from 'lucide-react'
import { getProduk, getKategori } from '../api/produk'
import ProductCard from '../components/ProductCard'

// ─── Helpers ─────────────────────────────────────────────────
const formatRp = (n) => 'Rp ' + Number(n).toLocaleString('id-ID')

const SORT_OPTIONS = [
  { value: 'terlaris', label: 'Terlaris' },
  { value: 'terbaru',  label: 'Terbaru'  },
  { value: 'termurah', label: 'Termurah' },
  { value: 'termahal', label: 'Termahal' },
  { value: 'rating',   label: 'Rating'   },
]

// ─── Skeleton Card ───────────────────────────────────────────
function SkeletonCard() {
  return (
    <div style={{ borderRadius: 16, overflow: 'hidden', border: '1.5px solid #FFE4EF', background: 'white' }}>
      <div style={{
        height: 190,
        background: 'linear-gradient(90deg, #FFF0F5 25%, #FFE4EF 50%, #FFF0F5 75%)',
        backgroundSize: '200% 100%',
        animation: 'shimmer 1.4s infinite',
      }} />
      <div style={{ padding: '12px 14px 14px' }}>
        {[70, 90, 55, 80, 100].map((w, i) => (
          <div key={i} style={{
            height: i === 1 ? 13 : 10,
            width: `${w}%`,
            background: '#FFE4EF',
            borderRadius: 6,
            marginBottom: 8,
          }} />
        ))}
      </div>
    </div>
  )
}

// ─── Price Range Slider ──────────────────────────────────────
function PriceRange({ min, max, value, onChange }) {
  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
        <span style={{ fontSize: 11, color: '#E91E8C', fontWeight: 600 }}>{formatRp(value[0])}</span>
        <span style={{ fontSize: 11, color: '#E91E8C', fontWeight: 600 }}>{formatRp(value[1])}</span>
      </div>
      <div style={{ position: 'relative', height: 20, display: 'flex', alignItems: 'center' }}>
        <div style={{
          position: 'absolute', left: 0, right: 0, height: 4,
          background: '#FFE4EF', borderRadius: 99,
        }} />
        <div style={{
          position: 'absolute',
          left: `${((value[0] - min) / (max - min)) * 100}%`,
          right: `${100 - ((value[1] - min) / (max - min)) * 100}%`,
          height: 4, background: '#E91E8C', borderRadius: 99,
        }} />
        <input type="range" min={min} max={max} value={value[0]}
          onChange={e => onChange([Math.min(Number(e.target.value), value[1] - 10000), value[1]])}
          style={{ position: 'absolute', width: '100%', opacity: 0, cursor: 'pointer', zIndex: 2, height: 20 }}
        />
        <input type="range" min={min} max={max} value={value[1]}
          onChange={e => onChange([value[0], Math.max(Number(e.target.value), value[0] + 10000)])}
          style={{ position: 'absolute', width: '100%', opacity: 0, cursor: 'pointer', zIndex: 2, height: 20 }}
        />
        {[value[0], value[1]].map((v, i) => (
          <div key={i} style={{
            position: 'absolute',
            left: `${((v - min) / (max - min)) * 100}%`,
            width: 16, height: 16, borderRadius: '50%',
            background: '#E91E8C', border: '2px solid white',
            boxShadow: '0 2px 6px rgba(233,30,140,0.4)',
            transform: 'translateX(-50%)',
            zIndex: 3,
          }} />
        ))}
      </div>
    </div>
  )
}

// ─── Main CatalogPage ────────────────────────────────────────
export default function CatalogPage() {
  const [searchParams, setSearchParams] = useSearchParams()

  // Filter state
  const [search,       setSearch]       = useState(searchParams.get('q') || '')
  const [kategoriAktif, setKategoriAktif] = useState(searchParams.get('kategori') || '')
  const [sort,         setSort]         = useState(searchParams.get('sort') || 'terlaris')
  const [hargaRange,   setHargaRange]   = useState([0, 1000000])
  const [ratingMin,    setRatingMin]    = useState(0)
  const [showFilter,   setShowFilter]   = useState(true)
  const [viewMode,     setViewMode]     = useState('grid') // grid | list
  const [page,         setPage]         = useState(1)
  const [showSortDrop, setShowSortDrop] = useState(false)

  // Sync URL params
  useEffect(() => {
    const params = {}
    if (search)        params.q        = search
    if (kategoriAktif) params.kategori = kategoriAktif
    if (sort !== 'terlaris') params.sort = sort
    setSearchParams(params)
    setPage(1)
  }, [search, kategoriAktif, sort])

  // Fetch kategori
  const { data: kategoriList = [] } = useQuery({
    queryKey: ['kategori'],
    queryFn:  getKategori,
    staleTime: Infinity,
  })

  // Fetch produk
  const { data, isLoading } = useQuery({
    queryKey: ['produk', { search, kategoriAktif, sort, hargaRange, ratingMin, page }],
    queryFn:  () => getProduk({
      q:          search,
      kategori:   kategoriAktif,
      sort,
      harga_min:  hargaRange[0],
      harga_max:  hargaRange[1],
      rating_min: ratingMin || undefined,
      page,
      per_page:   20,
    }),
    keepPreviousData: true,
  })

  const produkList = data?.data || []
  const totalData  = data?.total || 0
  const totalPage  = data?.last_page || 1

  const activeFiltersCount = [
    kategoriAktif,
    hargaRange[0] > 0 || hargaRange[1] < 1000000,
    ratingMin > 0,
  ].filter(Boolean).length

  const resetFilters = () => {
    setKategoriAktif('')
    setHargaRange([0, 1000000])
    setRatingMin(0)
    setSearch('')
  }

  return (
    <div style={{ background: '#FFF8FB', minHeight: '100vh', fontFamily: "'Nunito', 'Segoe UI', sans-serif" }}>
      <style>{`
        @keyframes shimmer {
          0%   { background-position: -200% 0 }
          100% { background-position:  200% 0 }
        }
        .sort-option:hover { background: #FFF0F5 !important; color: #E91E8C !important; }
      `}</style>

      <div style={{ maxWidth: 1280, margin: '0 auto', padding: '24px 20px' }}>

        {/* ── TOP SEARCH BAR ── */}
        <div style={{
          background: 'white', borderRadius: 16, padding: '14px 18px',
          marginBottom: 20, boxShadow: '0 2px 12px rgba(233,30,140,0.07)',
          display: 'flex', alignItems: 'center', gap: 12,
        }}>
          <div style={{ flex: 1, position: 'relative' }}>
            <Search size={16} color="#FF6B9D" style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)' }} />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Cari produk, merek, kategori..."
              style={{
                width: '100%', padding: '10px 14px 10px 40px',
                border: '1.5px solid #FFD6E8', borderRadius: 99,
                fontSize: 14, outline: 'none', background: '#FFF5F8',
                boxSizing: 'border-box',
              }}
              onFocus={e => e.target.style.borderColor = '#E91E8C'}
              onBlur={e => e.target.style.borderColor = '#FFD6E8'}
            />
            {search && (
              <button onClick={() => setSearch('')} style={{
                position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)',
                background: 'none', border: 'none', cursor: 'pointer', color: '#bbb',
              }}>
                <X size={14} />
              </button>
            )}
          </div>

          {/* Sort dropdown */}
          <div style={{ position: 'relative', flexShrink: 0 }}>
            <button
              onClick={() => setShowSortDrop(s => !s)}
              style={{
                display: 'flex', alignItems: 'center', gap: 6,
                padding: '10px 16px', border: '1.5px solid #FFD6E8',
                borderRadius: 99, background: 'white', cursor: 'pointer',
                fontSize: 13, fontWeight: 600, color: '#2D1B35',
              }}
            >
              {SORT_OPTIONS.find(s => s.value === sort)?.label}
              <ChevronDown size={14} color="#8B7B8B" />
            </button>
            {showSortDrop && (
              <div style={{
                position: 'absolute', right: 0, top: 'calc(100% + 6px)',
                background: 'white', borderRadius: 12,
                boxShadow: '0 8px 24px rgba(233,30,140,0.12)',
                minWidth: 140, zIndex: 50, overflow: 'hidden',
                border: '1px solid #FFE4EF',
              }}>
                {SORT_OPTIONS.map(opt => (
                  <button key={opt.value}
                    className="sort-option"
                    onClick={() => { setSort(opt.value); setShowSortDrop(false) }}
                    style={{
                      display: 'block', width: '100%', padding: '11px 16px',
                      textAlign: 'left', border: 'none', cursor: 'pointer',
                      fontSize: 13, fontWeight: sort === opt.value ? 700 : 400,
                      color: sort === opt.value ? '#E91E8C' : '#2D1B35',
                      background: sort === opt.value ? '#FFF0F5' : 'white',
                      borderBottom: '1px solid #FFF5F8',
                    }}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Filter toggle */}
          <button
            onClick={() => setShowFilter(f => !f)}
            style={{
              display: 'flex', alignItems: 'center', gap: 6,
              padding: '10px 16px',
              background: showFilter ? '#FFF0F5' : 'white',
              border: `1.5px solid ${showFilter ? '#E91E8C' : '#FFD6E8'}`,
              borderRadius: 99, cursor: 'pointer',
              fontSize: 13, fontWeight: 600,
              color: showFilter ? '#E91E8C' : '#2D1B35',
              flexShrink: 0,
            }}
          >
            <SlidersHorizontal size={15} />
            Filter
            {activeFiltersCount > 0 && (
              <span style={{
                background: '#E91E8C', color: 'white',
                borderRadius: '50%', width: 18, height: 18,
                fontSize: 10, fontWeight: 700,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>
                {activeFiltersCount}
              </span>
            )}
          </button>

          {/* View mode */}
          <div style={{ display: 'flex', border: '1.5px solid #FFD6E8', borderRadius: 99, overflow: 'hidden', flexShrink: 0 }}>
            {[
              { mode: 'grid', icon: <Grid2X2 size={15} /> },
              { mode: 'list', icon: <List size={15} /> },
            ].map(({ mode, icon }) => (
              <button key={mode} onClick={() => setViewMode(mode)} style={{
                padding: '8px 12px', border: 'none', cursor: 'pointer',
                background: viewMode === mode ? '#FFF0F5' : 'white',
                color: viewMode === mode ? '#E91E8C' : '#8B7B8B',
              }}>
                {icon}
              </button>
            ))}
          </div>
        </div>

        {/* Result info */}
        {search && (
          <p style={{ fontSize: 13, color: '#8B7B8B', marginBottom: 16 }}>
            <span style={{ fontWeight: 700, color: '#2D1B35' }}>{totalData}</span> hasil untuk &ldquo;<span style={{ color: '#E91E8C' }}>{search}</span>&rdquo;
          </p>
        )}

        <div style={{ display: 'flex', gap: 20, alignItems: 'flex-start' }}>

          {/* ── SIDEBAR FILTER ── */}
          {showFilter && (
            <aside style={{
              width: 240, flexShrink: 0,
              background: 'white', borderRadius: 16,
              padding: '20px 18px',
              boxShadow: '0 2px 12px rgba(233,30,140,0.07)',
              border: '1px solid #FFE4EF',
              position: 'sticky', top: 80,
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
                <h3 style={{ fontSize: 14, fontWeight: 800, color: '#2D1B35', margin: 0 }}>Filter</h3>
                {activeFiltersCount > 0 && (
                  <button onClick={resetFilters} style={{
                    background: 'none', border: 'none', cursor: 'pointer',
                    fontSize: 12, color: '#E91E8C', fontWeight: 600,
                  }}>
                    Reset
                  </button>
                )}
              </div>

              {/* Kategori */}
              <div style={{ marginBottom: 24 }}>
                <p style={{ fontSize: 12, fontWeight: 800, color: '#2D1B35', marginBottom: 10, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                  Kategori
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <button
                    onClick={() => setKategoriAktif('')}
                    style={{
                      textAlign: 'left', padding: '8px 12px', borderRadius: 8,
                      border: 'none', cursor: 'pointer', fontSize: 13, fontWeight: 500,
                      background: !kategoriAktif ? '#FFF0F5' : 'transparent',
                      color: !kategoriAktif ? '#E91E8C' : '#4A3A4A',
                      transition: 'all 0.15s',
                    }}
                  >
                    Semua Kategori
                  </button>
                  {kategoriList.map(k => (
                    <button key={k.id_kategori}
                      onClick={() => setKategoriAktif(k.slug)}
                      style={{
                        textAlign: 'left', padding: '8px 12px', borderRadius: 8,
                        border: 'none', cursor: 'pointer', fontSize: 13, fontWeight: 500,
                        background: kategoriAktif === k.slug ? '#FFF0F5' : 'transparent',
                        color: kategoriAktif === k.slug ? '#E91E8C' : '#4A3A4A',
                        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                        transition: 'all 0.15s',
                      }}
                      onMouseEnter={e => { if (kategoriAktif !== k.slug) e.currentTarget.style.background = '#FFF8FB' }}
                      onMouseLeave={e => { if (kategoriAktif !== k.slug) e.currentTarget.style.background = 'transparent' }}
                    >
                      <span>{k.nama_kategori}</span>
                      {k.jumlah_produk !== undefined && (
                        <span style={{ fontSize: 11, color: '#FF6B9D', background: '#FFF0F5', borderRadius: 99, padding: '1px 7px' }}>
                          {k.jumlah_produk}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </div>

              {/* Harga */}
              <div style={{ marginBottom: 24 }}>
                <p style={{ fontSize: 12, fontWeight: 800, color: '#2D1B35', marginBottom: 12, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                  Rentang Harga
                </p>
                <PriceRange
                  min={0} max={1000000}
                  value={hargaRange}
                  onChange={setHargaRange}
                />
                <div style={{ display: 'flex', gap: 6, marginTop: 12 }}>
                  {[[0, 100000], [100000, 300000], [300000, 1000000]].map(([mn, mx]) => (
                    <button key={mn}
                      onClick={() => setHargaRange([mn, mx])}
                      style={{
                        flex: 1, padding: '5px 0',
                        border: `1px solid ${hargaRange[0] === mn && hargaRange[1] === mx ? '#E91E8C' : '#FFD6E8'}`,
                        borderRadius: 6, background: hargaRange[0] === mn && hargaRange[1] === mx ? '#FFF0F5' : 'white',
                        color: hargaRange[0] === mn && hargaRange[1] === mx ? '#E91E8C' : '#8B7B8B',
                        fontSize: 10, fontWeight: 600, cursor: 'pointer',
                      }}
                    >
                      {mn === 0 ? '< 100rb' : mn === 100000 ? '100-300rb' : '> 300rb'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Rating */}
              <div>
                <p style={{ fontSize: 12, fontWeight: 800, color: '#2D1B35', marginBottom: 10, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                  Rating
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <button
                    onClick={() => setRatingMin(0)}
                    style={{
                      textAlign: 'left', padding: '7px 12px', borderRadius: 8,
                      border: 'none', cursor: 'pointer', fontSize: 13,
                      background: ratingMin === 0 ? '#FFF0F5' : 'transparent',
                      color: ratingMin === 0 ? '#E91E8C' : '#4A3A4A',
                    }}
                  >
                    Semua Rating
                  </button>
                  {[5, 4, 3].map(r => (
                    <button key={r}
                      onClick={() => setRatingMin(r)}
                      style={{
                        textAlign: 'left', padding: '7px 12px', borderRadius: 8,
                        border: 'none', cursor: 'pointer',
                        background: ratingMin === r ? '#FFF0F5' : 'transparent',
                        display: 'flex', alignItems: 'center', gap: 6,
                        transition: 'all 0.15s',
                      }}
                      onMouseEnter={e => { if (ratingMin !== r) e.currentTarget.style.background = '#FFF8FB' }}
                      onMouseLeave={e => { if (ratingMin !== r) e.currentTarget.style.background = 'transparent' }}
                    >
                      <div style={{ display: 'flex', gap: 2 }}>
                        {[1,2,3,4,5].map(i => (
                          <span key={i} style={{ color: i <= r ? '#FFC107' : '#E0E0E0', fontSize: 13 }}>★</span>
                        ))}
                      </div>
                      <span style={{ fontSize: 12, color: ratingMin === r ? '#E91E8C' : '#8B7B8B' }}>
                        {r === 5 ? 'Saja' : '& ke atas'}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </aside>
          )}

          {/* ── PRODUCT GRID ── */}
          <div style={{ flex: 1, minWidth: 0 }}>

            {/* Active filter chips */}
            {activeFiltersCount > 0 && (
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
                {kategoriAktif && (
                  <span style={{
                    display: 'flex', alignItems: 'center', gap: 6,
                    padding: '5px 12px', background: '#FFF0F5',
                    border: '1px solid #FF6B9D', borderRadius: 99,
                    fontSize: 12, color: '#E91E8C', fontWeight: 600,
                  }}>
                    {kategoriList.find(k => k.slug === kategoriAktif)?.nama_kategori || kategoriAktif}
                    <button onClick={() => setKategoriAktif('')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#E91E8C', padding: 0, display: 'flex' }}>
                      <X size={12} />
                    </button>
                  </span>
                )}
                {ratingMin > 0 && (
                  <span style={{
                    display: 'flex', alignItems: 'center', gap: 6,
                    padding: '5px 12px', background: '#FFF0F5',
                    border: '1px solid #FF6B9D', borderRadius: 99,
                    fontSize: 12, color: '#E91E8C', fontWeight: 600,
                  }}>
                    ★ {ratingMin}+
                    <button onClick={() => setRatingMin(0)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#E91E8C', padding: 0, display: 'flex' }}>
                      <X size={12} />
                    </button>
                  </span>
                )}
              </div>
            )}

            {/* Result count */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <p style={{ fontSize: 13, color: '#8B7B8B' }}>
                Menampilkan <strong style={{ color: '#2D1B35' }}>{produkList.length}</strong> dari <strong style={{ color: '#2D1B35' }}>{totalData}</strong> produk
              </p>
            </div>

            {/* Loading */}
            {isLoading && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))', gap: 16 }}>
                {[...Array(12)].map((_, i) => <SkeletonCard key={i} />)}
              </div>
            )}

            {/* Empty */}
            {!isLoading && produkList.length === 0 && (
              <div style={{
                textAlign: 'center', padding: '60px 24px',
                background: 'white', borderRadius: 16,
                border: '1px solid #FFE4EF',
              }}>
                <p style={{ fontSize: 48, marginBottom: 12 }}>🔍</p>
                <h3 style={{ fontSize: 18, color: '#2D1B35', marginBottom: 8 }}>Produk tidak ditemukan</h3>
                <p style={{ fontSize: 14, color: '#8B7B8B', marginBottom: 20 }}>Coba ubah filter atau kata kunci pencarian</p>
                <button onClick={resetFilters} style={{
                  background: 'linear-gradient(135deg, #FF6B9D, #E91E8C)',
                  color: 'white', border: 'none', borderRadius: 99,
                  padding: '10px 24px', fontSize: 13, fontWeight: 700, cursor: 'pointer',
                }}>
                  Reset Filter
                </button>
              </div>
            )}

            {/* Product grid */}
            {!isLoading && produkList.length > 0 && (
              <div style={{
                display: 'grid',
                gridTemplateColumns: viewMode === 'list'
                  ? '1fr'
                  : 'repeat(auto-fill, minmax(190px, 1fr))',
                gap: 16,
              }}>
                {produkList.map(p => (
                  viewMode === 'list'
                    ? <ProductCardList key={p.id_produk} produk={p} />
                    : <ProductCard key={p.id_produk} produk={p} />
                ))}
              </div>
            )}

            {/* Pagination */}
            {totalPage > 1 && (
              <div style={{ display: 'flex', justifyContent: 'center', gap: 6, marginTop: 32 }}>
                <button
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                  disabled={page === 1}
                  style={{
                    padding: '8px 16px', borderRadius: 99,
                    border: '1.5px solid #FFD6E8', background: 'white',
                    color: page === 1 ? '#ccc' : '#E91E8C',
                    cursor: page === 1 ? 'not-allowed' : 'pointer',
                    fontSize: 13, fontWeight: 600,
                  }}
                >
                  ← Prev
                </button>

                {[...Array(Math.min(totalPage, 7))].map((_, i) => {
                  const p = i + 1
                  return (
                    <button key={p} onClick={() => setPage(p)} style={{
                      width: 36, height: 36, borderRadius: '50%',
                      border: `1.5px solid ${page === p ? '#E91E8C' : '#FFD6E8'}`,
                      background: page === p ? '#E91E8C' : 'white',
                      color: page === p ? 'white' : '#2D1B35',
                      cursor: 'pointer', fontSize: 13, fontWeight: 600,
                    }}>
                      {p}
                    </button>
                  )
                })}

                <button
                  onClick={() => setPage(p => Math.min(totalPage, p + 1))}
                  disabled={page === totalPage}
                  style={{
                    padding: '8px 16px', borderRadius: 99,
                    border: '1.5px solid #FFD6E8', background: 'white',
                    color: page === totalPage ? '#ccc' : '#E91E8C',
                    cursor: page === totalPage ? 'not-allowed' : 'pointer',
                    fontSize: 13, fontWeight: 600,
                  }}
                >
                  Next →
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

// ─── List View Card ───────────────────────────────────────────
function ProductCardList({ produk }) {
  const {
    slug, nama_produk, harga, harga_coret,
    rating, total_ulasan, stok, foto_utama,
    foto_produk, brand, deskripsi,
  } = produk

  const diskon = harga_coret && harga_coret > harga
    ? Math.round(((harga_coret - harga) / harga_coret) * 100) : 0
  const fotoUrl = foto_produk?.[0]?.url_foto || foto_utama
  const avgRating = Number(rating || 0)

  return (
    <a href={`/produk/${slug}`} style={{ textDecoration: 'none' }}>
      <div style={{
        display: 'flex', gap: 16, background: 'white',
        borderRadius: 16, border: '1.5px solid #FFE4EF',
        padding: 16, transition: 'box-shadow 0.2s',
        cursor: 'pointer',
      }}
        onMouseEnter={e => e.currentTarget.style.boxShadow = '0 8px 24px rgba(233,30,140,0.1)'}
        onMouseLeave={e => e.currentTarget.style.boxShadow = 'none'}
      >
        {/* Image */}
        <div style={{
          width: 120, height: 120, borderRadius: 12, overflow: 'hidden',
          background: '#FFF0F5', flexShrink: 0, position: 'relative',
        }}>
          {fotoUrl ? (
            <img src={`/storage/${fotoUrl}`} alt={nama_produk}
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              onError={e => { e.target.src = 'https://placehold.co/120x120/FFE4EF/E91E8C?text=✿' }}
            />
          ) : (
            <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 32 }}>✿</div>
          )}
          {diskon > 0 && (
            <div style={{
              position: 'absolute', top: 6, left: 6,
              background: '#FF3366', color: 'white',
              fontSize: 10, fontWeight: 700, padding: '2px 6px', borderRadius: 5,
            }}>-{diskon}%</div>
          )}
        </div>

        {/* Info */}
        <div style={{ flex: 1, minWidth: 0 }}>
          {brand?.nama_brand && (
            <p style={{ fontSize: 10, fontWeight: 700, color: '#FF6B9D', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 4 }}>
              {brand.nama_brand}
            </p>
          )}
          <p style={{ fontSize: 15, fontWeight: 700, color: '#2D1B35', marginBottom: 6 }}>{nama_produk}</p>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
            <span style={{ color: '#FFC107', fontSize: 13 }}>{'★'.repeat(Math.round(avgRating))}{'☆'.repeat(5 - Math.round(avgRating))}</span>
            <span style={{ fontSize: 12, color: '#8B7B8B' }}>{avgRating.toFixed(1)} ({total_ulasan || 0})</span>
          </div>
          {deskripsi && (
            <p style={{
              fontSize: 12, color: '#8B7B8B', lineHeight: 1.5, marginBottom: 10,
              display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden',
            }}>
              {deskripsi}
            </p>
          )}
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{ fontSize: 17, fontWeight: 700, color: '#E91E8C' }}>{formatRp(harga)}</span>
            {harga_coret && harga_coret > harga && (
              <span style={{ fontSize: 12, color: '#bbb', textDecoration: 'line-through' }}>{formatRp(harga_coret)}</span>
            )}
          </div>
        </div>

        {/* Action */}
        <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 8, flexShrink: 0 }}>
          <button
            onClick={e => { e.preventDefault(); e.stopPropagation() }}
            style={{
              padding: '9px 20px',
              background: 'linear-gradient(135deg, #FF6B9D, #E91E8C)',
              color: 'white', border: 'none', borderRadius: 99,
              fontSize: 12, fontWeight: 700, cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            + Keranjang
          </button>
          <span style={{ textAlign: 'center', fontSize: 11, color: stok > 0 ? '#00C897' : '#FF5722', fontWeight: 600 }}>
            {stok > 0 ? `Stok: ${stok}` : 'Habis'}
          </span>
        </div>
      </div>
    </a>
  )
}