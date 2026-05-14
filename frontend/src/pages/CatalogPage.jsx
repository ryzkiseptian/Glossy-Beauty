import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  ArrowRight,
  Grid2X2,
  List,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react'
import { getKategori, getProduk } from '../services/produk'
import ProductGrid from '../components/product/ProductGrid'
import Button from '../components/ui/Button'
import Badge from '../components/ui/Badge'
import Input from '../components/ui/Input'
import PageContainer from '../components/ui/PageContainer'
import SectionHeading from '../components/ui/SectionHeading'
import { orderProductShades } from '../data/productImageMap'
import { resolveProductImage } from '../utils/productImageResolver'

const SORT_OPTIONS = [
  { value: 'terlaris', label: 'Paling dicari' },
  { value: 'terbaru', label: 'Terbaru' },
  { value: 'termurah', label: 'Harga termurah' },
  { value: 'termahal', label: 'Harga tertinggi' },
]

const formatRp = (n) => 'Rp ' + Number(n).toLocaleString('id-ID')

function CatalogSkeleton() {
  return (
    <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: 6 }).map((_, index) => (
        <div
          key={index}
          className="skeleton h-[24rem] rounded-[1.75rem]"
        />
      ))}
    </div>
  )
}

function RangePreset({ active, children, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full border px-3 py-2 text-xs font-semibold transition ${
        active
          ? 'border-brand-200 bg-brand-50 text-brand-600'
          : 'border-surface-200 bg-white text-ink-700 hover:border-brand-200 hover:bg-surface-50'
      }`}
    >
      {children}
    </button>
  )
}

function CatalogListItem({ produk }) {
  const shades = orderProductShades(produk?.nama_produk, produk?.shades || [])
  const selectedShade = shades.length > 1 ? null : shades[0] || null
  const imageSrc = resolveProductImage(produk, selectedShade)
  const displayPrice = selectedShade?.harga ?? produk?.harga_mulai ?? produk?.harga ?? 0
  const showPriceFrom = Boolean(produk?.punya_variasi_harga)

  return (
    <Link
      to={`/produk/${produk.slug}`}
      className="group grid gap-5 rounded-[1.75rem] border border-surface-200 bg-white p-5 shadow-soft transition hover:-translate-y-1 hover:shadow-card sm:grid-cols-[11rem_minmax(0,1fr)]"
    >
      <div className="overflow-hidden rounded-[1.5rem] bg-[radial-gradient(circle_at_top,_rgba(255,255,255,0.98),_rgba(252,248,247,0.95)_50%,_rgba(243,236,234,0.88))] p-4">
        <div className="aspect-square">
          <img src={imageSrc} alt={produk.nama_produk} className="h-full w-full object-contain transition duration-500 group-hover:scale-[1.03]" />
        </div>
      </div>

      <div className="flex min-w-0 flex-col justify-between gap-4">
        <div>
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <Badge variant="neutral">{produk.kategori?.nama_kategori || 'Kosmetik'}</Badge>
            <Badge variant={produk.stok > 0 ? 'success' : 'danger'}>
              {produk.stok > 0 ? `Stok ${produk.stok}` : 'Stok Habis'}
            </Badge>
          </div>

          {produk.brand?.nama_brand && (
            <p className="eyebrow mb-2">
              {produk.brand.nama_brand}
            </p>
          )}
          <h3 className="text-xl font-bold text-ink-900">{produk.nama_produk}</h3>
          <p className="body-muted mt-2 line-clamp-2 max-w-2xl">
            {produk.deskripsi || 'Pilihan yang cocok untuk daily look atau touch-up.'}
          </p>
        </div>

        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.24em] text-ink-500">
              {showPriceFrom ? 'Harga mulai' : 'Harga'}
            </p>
            <p className="price-display">{formatRp(displayPrice)}</p>
          </div>

          <div className="inline-flex items-center gap-2 rounded-full bg-surface-100 px-4 py-2 text-sm font-semibold text-brand-600">
            Lihat detail
            <ArrowRight size={16} className="transition group-hover:translate-x-1" />
          </div>
        </div>
      </div>
    </Link>
  )
}

export default function CatalogPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [hargaRange, setHargaRange] = useState([0, 1000000])
  const [viewMode, setViewMode] = useState('grid')
  const search = searchParams.get('q') || ''
  const kategoriAktif = searchParams.get('kategori') || ''
  const sort = searchParams.get('sort') || 'terlaris'

  const updateCatalogParams = (updates) => {
    const nextParams = new URLSearchParams(searchParams)

    Object.entries(updates).forEach(([key, value]) => {
      const normalizedValue = typeof value === 'string' ? value.trim() : value

      if (!normalizedValue || (key === 'sort' && normalizedValue === 'terlaris')) {
        nextParams.delete(key)
      } else {
        nextParams.set(key, String(normalizedValue))
      }
    })

    setSearchParams(nextParams, { replace: true })
  }

  const { data: kategoriList = [] } = useQuery({
    queryKey: ['kategori'],
    queryFn: getKategori,
    staleTime: Infinity,
  })

  const { data, isLoading } = useQuery({
    queryKey: ['produk', { search, kategoriAktif, sort, hargaRange }],
    queryFn: () => getProduk({
      q: search,
      kategori: kategoriAktif,
      sort,
      harga_min: hargaRange[0],
      harga_max: hargaRange[1],
      per_page: 20,
      page: 1,
    }),
    keepPreviousData: true,
  })

  const products = data?.data || []
  const totalData = data?.total || products.length

  const activeFilterBadges = []

  if (kategoriAktif) {
    activeFilterBadges.push({
      key: 'kategori',
      label: kategoriList.find((item) => item.slug === kategoriAktif)?.nama_kategori || kategoriAktif,
      onRemove: () => updateCatalogParams({ kategori: '' }),
    })
  }

  if (hargaRange[0] > 0 || hargaRange[1] < 1000000) {
    activeFilterBadges.push({
      key: 'harga',
      label: `${formatRp(hargaRange[0])} - ${formatRp(hargaRange[1])}`,
      onRemove: () => setHargaRange([0, 1000000]),
    })
  }

  if (search) {
    activeFilterBadges.push({
      key: 'search',
      label: `Cari: ${search}`,
      onRemove: () => updateCatalogParams({ q: '' }),
    })
  }

  const resetFilters = () => {
    setSearchParams({}, { replace: true })
    setHargaRange([0, 1000000])
  }

  return (
    <div className="min-h-screen bg-[linear-gradient(180deg,#fcf8f7_0%,#fffdfc_32%,#f3ecea_100%)] pb-16">
      <PageContainer className="pt-8">
        <section className="rounded-[2rem] border border-surface-200 bg-white p-6 shadow-card sm:p-8">
          <SectionHeading
            eyebrow="Katalog"
            title="Cari produk yang paling sesuai"
            description="Gunakan filter, pencarian, dan urutan produk untuk menemukan pilihan yang paling sesuai."
          />

          <div className="mt-6 grid gap-4 lg:grid-cols-[17rem_minmax(0,1fr)] lg:items-start">
            <aside className="rounded-[1.75rem] border border-surface-200 bg-[linear-gradient(180deg,rgba(255,255,255,0.96),rgba(252,248,247,0.92))] p-5 shadow-soft lg:sticky lg:top-24">
              <div className="mb-5 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-100 text-brand-600">
                    <SlidersHorizontal size={16} />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-ink-900">Filter</p>
                    <p className="text-xs text-ink-500">{activeFilterBadges.length} filter aktif</p>
                  </div>
                </div>
                <button type="button" onClick={resetFilters} className="text-xs font-semibold text-brand-600">
                  Reset semua
                </button>
              </div>

              <div className="space-y-6">
                <div>
                  <p className="mb-3 text-[11px] font-bold uppercase tracking-[0.28em] text-ink-500">
                    Kategori
                  </p>
                  <div className="flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={() => updateCatalogParams({ kategori: '' })}
                      className={`rounded-2xl border px-4 py-3 text-left text-sm font-semibold transition ${
                        !kategoriAktif
                          ? 'border-brand-200 bg-brand-50 text-brand-600'
                          : 'border-surface-200 bg-white text-ink-700 hover:border-brand-200 hover:bg-surface-50/60'
                      }`}
                    >
                      Semua kategori
                    </button>
                    {kategoriList.map((kategori) => (
                      <button
                        key={kategori.id_kategori}
                        type="button"
                        onClick={() => updateCatalogParams({ kategori: kategori.slug })}
                        className={`flex items-center justify-between rounded-2xl border px-4 py-3 text-left text-sm font-semibold transition ${
                          kategoriAktif === kategori.slug
                            ? 'border-brand-200 bg-brand-50 text-brand-600'
                            : 'border-surface-200 bg-white text-ink-700 hover:border-brand-200 hover:bg-surface-50/60'
                        }`}
                      >
                        <span>{kategori.nama_kategori}</span>
                        <span className="rounded-full bg-white/80 px-2 py-1 text-[11px] text-ink-500">
                          {kategori.jumlah_produk}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="mb-3 text-[11px] font-bold uppercase tracking-[0.28em] text-ink-500">
                    Rentang harga
                  </p>
                  <div className="rounded-[1.25rem] border border-surface-200 bg-white p-4">
                    <div className="mb-4 flex items-center justify-between text-xs font-semibold text-brand-600">
                      <span>{formatRp(hargaRange[0])}</span>
                      <span>{formatRp(hargaRange[1])}</span>
                    </div>

                    <div className="space-y-3">
                      <input
                        type="range"
                        min="0"
                        max="1000000"
                        step="10000"
                        value={hargaRange[0]}
                        onChange={(event) => setHargaRange([
                          Math.min(Number(event.target.value), hargaRange[1] - 10000),
                          hargaRange[1],
                        ])}
                        className="w-full accent-brand-500"
                      />
                      <input
                        type="range"
                        min="0"
                        max="1000000"
                        step="10000"
                        value={hargaRange[1]}
                        onChange={(event) => setHargaRange([
                          hargaRange[0],
                          Math.max(Number(event.target.value), hargaRange[0] + 10000),
                        ])}
                        className="w-full accent-brand-500"
                      />
                    </div>

                    <div className="mt-4 flex flex-wrap gap-2">
                      <RangePreset active={hargaRange[0] === 0 && hargaRange[1] === 100000} onClick={() => setHargaRange([0, 100000])}>
                        {'< 100rb'}
                      </RangePreset>
                      <RangePreset active={hargaRange[0] === 100000 && hargaRange[1] === 300000} onClick={() => setHargaRange([100000, 300000])}>
                        100-300rb
                      </RangePreset>
                      <RangePreset active={hargaRange[0] === 300000 && hargaRange[1] === 1000000} onClick={() => setHargaRange([300000, 1000000])}>
                        {'> 300rb'}
                      </RangePreset>
                    </div>
                  </div>
                </div>
              </div>
            </aside>

            <div className="space-y-5">
              <div className="rounded-[1.75rem] border border-surface-200 bg-white p-4 shadow-soft sm:p-5">
                <div className="flex flex-col gap-4">
                  <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto_auto] lg:items-center">
                    <div className="relative">
                      <Search size={17} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-brand-400" />
                      <Input
                        value={search}
                        onChange={(event) => updateCatalogParams({ q: event.target.value })}
                        placeholder="Cari produk atau brand favorit..."
                        className="pl-11 pr-11"
                      />
                      {search && (
                        <button
                          type="button"
                          onClick={() => updateCatalogParams({ q: '' })}
                          className="absolute right-4 top-1/2 -translate-y-1/2 text-ink-500"
                        >
                          <X size={16} />
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-2 overflow-x-auto rounded-full border border-surface-200 bg-surface-50 p-1">
                      {SORT_OPTIONS.map((option) => (
                        <button
                          key={option.value}
                          type="button"
                          onClick={() => updateCatalogParams({ sort: option.value })}
                          className={`shrink-0 whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold transition ${
                            sort === option.value
                              ? 'bg-white text-brand-600 shadow-[0_10px_20px_rgba(180,84,108,0.12)]'
                              : 'text-ink-700 hover:text-brand-600'
                          }`}
                        >
                          {option.label}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-2 rounded-full border border-surface-200 bg-surface-50 p-1">
                      {[
                        { value: 'grid', icon: Grid2X2 },
                        { value: 'list', icon: List },
                      ].map((item) => {
                        const Icon = item.icon

                        return (
                          <button
                            key={item.value}
                            type="button"
                            onClick={() => setViewMode(item.value)}
                            className={`flex h-10 w-10 items-center justify-center rounded-full transition ${
                              viewMode === item.value
                                ? 'bg-white text-brand-600 shadow-[0_10px_20px_rgba(180,84,108,0.12)]'
                                : 'text-ink-700'
                            }`}
                          >
                            <Icon size={16} />
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  <div className="flex flex-col gap-3 border-t border-surface-200 pt-4 sm:flex-row sm:items-center sm:justify-between">
                    <p className="body-muted">
                      Menampilkan <span className="font-bold text-ink-900">{products.length}</span> dari{' '}
                      <span className="font-bold text-ink-900">{totalData}</span> produk yang sesuai
                    </p>

                    <div className="flex flex-wrap gap-2">
                      {activeFilterBadges.map((badge) => (
                        <button
                          key={badge.key}
                          type="button"
                          onClick={badge.onRemove}
                          className="inline-flex items-center gap-2 rounded-full border border-brand-200 bg-brand-50 px-3 py-1.5 text-xs font-semibold text-brand-600"
                        >
                          <span>{badge.label}</span>
                          <X size={13} />
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {isLoading ? (
                <CatalogSkeleton />
              ) : products.length === 0 ? (
                <div className="rounded-[1.75rem] border border-surface-200 bg-white px-6 py-14 text-center shadow-soft">
                  <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-surface-100 text-brand-600">
                    <Search size={24} />
                  </div>
                  <h3 className="heading-section">Produk belum ditemukan</h3>
                  <p className="body-muted mx-auto mt-3 max-w-md">
                    Ubah kata kunci atau reset filter untuk melihat pilihan lainnya.
                  </p>
                  <Button onClick={resetFilters} className="mt-6">
                    Reset filter
                  </Button>
                </div>
              ) : viewMode === 'grid' ? (
                <ProductGrid products={products} />
              ) : (
                <div className="space-y-4">
                  {products.map((product) => (
                    <CatalogListItem key={product.id_produk} produk={product} />
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>
      </PageContainer>
    </div>
  )
}
