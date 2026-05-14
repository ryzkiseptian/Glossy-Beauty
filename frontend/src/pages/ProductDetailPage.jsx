import { useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  ChevronRight,
  Heart,
  Minus,
  Plus,
    RotateCcw,
    Share2,
    Shield,
    ShoppingCart,
    Star,
    Truck,
} from 'lucide-react'
import toast from 'react-hot-toast'
import { getProdukDetail } from '../services/produk'
import { useCartStore } from '../store/cartStore'
import { useAuthStore } from '../store/authStore'
import { orderProductShades } from '../data/productImageMap'
import ProductGrid from '../components/product/ProductGrid'
import {
  FALLBACK_PRODUCT_IMAGE,
  resolveProductImageCandidates,
} from '../utils/productImageResolver'

const formatRp = (n) => 'Rp ' + Number(n).toLocaleString('id-ID')

const PRODUCT_BENEFITS = [
  {
    icon: Shield,
    title: 'Original & aman',
    description: 'Dari brand yang sudah dikenal dan mudah dicek.',
    accent: 'bg-emerald-100 text-emerald-600',
  },
  {
    icon: Truck,
    title: 'Packing aman',
    description: 'Dikirim rapi biar sampai dalam kondisi siap dipakai.',
    accent: 'bg-brand-50 text-brand-600',
  },
  {
    icon: RotateCcw,
    title: 'Kalau ada kendala, ada bantuan',
    description: 'Kalau produk yang datang tidak sesuai, kamu tetap bisa dibantu.',
    accent: 'bg-sky-100 text-sky-600',
  },
]

export default function ProductDetailPage() {
  const { slug } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const addItem = useCartStore((state) => state.addItem)
  const isLogin = useAuthStore((state) => state.isLoggedIn?.() ?? !!state.user)

  const [selectedShadeState, setSelectedShadeState] = useState({ key: '', id: null })
  const [qtyState, setQtyState] = useState({ key: '', value: 1 })
  const [activeTab, setActiveTab] = useState('deskripsi')
  const [imageState, setImageState] = useState({ key: '', index: 0 })

  const { data, isLoading, error } = useQuery({
    queryKey: ['produk-detail', slug],
    queryFn: () => getProdukDetail(slug),
    enabled: Boolean(slug),
  })

  const produk = data?.produk
  const serupa = Array.isArray(data?.serupa) ? data.serupa.filter(Boolean) : []
  const shades = Array.isArray(produk?.shades)
    ? orderProductShades(produk?.nama_produk, produk.shades).filter(Boolean)
    : []
  const productContextKey = String(produk?.id_produk || slug || 'product')
  const hasAnyShade = shades.length > 0
  const hasShadeOptions = shades.length > 1
  const selectedShadeId = selectedShadeState.key === productContextKey ? selectedShadeState.id : null
  const selectedShade = hasShadeOptions
    ? shades.find((shade) => shade.id_shade === selectedShadeId) || null
    : shades[0] || null
  const qty = qtyState.key === productContextKey ? qtyState.value : 1
  const displayPrice = selectedShade?.harga ?? produk?.harga_mulai ?? produk?.harga ?? 0
  const displayStock = selectedShade?.stok ?? produk?.stok ?? 0
  const showPriceFrom = !selectedShadeId && Boolean(produk?.punya_variasi_harga)
  const isAvailable = displayStock > 0
  const imageCandidates = resolveProductImageCandidates(produk, selectedShade)
  const galleryImages = [...new Set(imageCandidates)].filter((image) => Boolean(image) && image !== FALLBACK_PRODUCT_IMAGE)
  const thumbnailImages = galleryImages.slice(0, 4)
  const imageContextKey = `${productContextKey}:${selectedShade?.id_shade || 'default'}`
  const imageIndex = imageState.key === imageContextKey ? imageState.index : 0
  const safeImageIndex = Math.min(imageIndex, Math.max(galleryImages.length - 1, 0))
  const imageSrc = galleryImages[safeImageIndex] || FALLBACK_PRODUCT_IMAGE
  const ulasan = Array.isArray(produk?._raw?.reviews)
    ? produk._raw.reviews
    : Array.isArray(produk?.ulasan)
      ? produk.ulasan
      : []
  const ratingCount = ulasan.length || produk?.total_ulasan || 0
  const avgRating = Number(produk?._raw?.average_rating ?? produk?.rating ?? 0)

  const handleImageError = () => {
    setImageState((current) => {
      const currentIndex = current.key === imageContextKey ? current.index : 0
      const nextIndex = currentIndex < galleryImages.length - 1 ? currentIndex + 1 : currentIndex

      return {
        key: imageContextKey,
        index: nextIndex,
      }
    })
  }

  const ensurePurchaseReady = () => {
    if (!isLogin) {
      navigate('/login', { state: { from: location } })
      return false
    }

    if (hasShadeOptions && !selectedShade) {
      toast.error('Pilih shade dulu sebelum lanjut checkout.')
      return false
    }

    if (!isAvailable) {
      toast.error('Produk ini sedang kosong.')
      return false
    }

    return true
  }

  const buildCartProduct = () => ({
    ...produk,
    harga: displayPrice,
    foto_utama: selectedShade?.foto_utama || produk?.foto_utama,
  })

  const handleAddCart = () => {
    if (!ensurePurchaseReady()) return
    addItem(buildCartProduct(), selectedShade, qty)
    toast.success(`${produk.nama_produk} sudah masuk ke keranjang`)
  }

  const handleBuyNow = () => {
    if (!ensurePurchaseReady()) return
    addItem(buildCartProduct(), selectedShade, qty)
    navigate('/keranjang')
  }

  if (isLoading) {
    return (
      <div className="mx-auto max-w-app px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-[1fr_1.02fr]">
          <div className="space-y-4">
            <div className="skeleton h-[30rem] rounded-[2rem]" />
            <div className="grid grid-cols-4 gap-3">
              {Array.from({ length: 4 }).map((_, index) => (
                <div key={index} className="skeleton h-24 rounded-[1.25rem]" />
              ))}
            </div>
          </div>
          <div className="space-y-4">
            <div className="skeleton h-10 w-2/3 rounded-xl" />
            <div className="skeleton h-6 w-1/3 rounded-xl" />
            <div className="skeleton h-28 rounded-[1.5rem]" />
            <div className="skeleton h-24 rounded-[1.5rem]" />
            <div className="skeleton h-14 rounded-full" />
          </div>
        </div>
      </div>
    )
  }

  if (error || !produk) {
    return (
      <div className="px-4 py-20 text-center sm:px-6 lg:px-8">
        <p className="text-lg text-ink-500">Produk ini belum tersedia sekarang</p>
        <Link
          to="/katalog"
          className="mt-5 inline-flex rounded-full bg-brand-500 px-6 py-3 text-sm font-semibold text-white transition hover:bg-brand-600"
        >
          Balik ke katalog
        </Link>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[linear-gradient(180deg,#fcf8f7_0%,#fffdfc_35%,#f3ecea_100%)]">
      <div className="mx-auto max-w-app px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-wrap items-center gap-2 text-sm text-ink-500">
          <Link to="/" className="font-medium text-brand-600">Beranda</Link>
          <ChevronRight size={14} />
          <Link to="/katalog" className="font-medium text-brand-600">Katalog</Link>
          {produk?.kategori && (
            <>
              <ChevronRight size={14} />
              <Link
                to={`/katalog?kategori=${produk.kategori.slug || ''}`}
                className="font-medium text-brand-600"
              >
                {produk.kategori.nama_kategori}
              </Link>
            </>
          )}
          <ChevronRight size={14} />
          <span className="font-semibold text-ink-900">{produk.nama_produk}</span>
        </div>

        <section className="overflow-hidden rounded-[2rem] border border-surface-200 bg-white p-6 shadow-card sm:p-8">
          <div className="grid gap-8 lg:grid-cols-[1fr_1.02fr]">
            <div>
              <div className="relative overflow-hidden rounded-[1.75rem] border border-surface-200 bg-[radial-gradient(circle_at_top,_rgba(255,255,255,0.98),_rgba(252,248,247,0.94)_52%,_rgba(243,236,234,0.88))] p-6">
                <button
                  type="button"
                  className="absolute right-5 top-5 z-10 flex h-11 w-11 items-center justify-center rounded-full border border-white/70 bg-white/85 text-brand-600 shadow-[0_12px_24px_rgba(43,37,39,0.08)] backdrop-blur"
                >
                  <Heart size={18} />
                </button>

                <div className="absolute left-6 top-6 z-10 flex gap-2">
                  <span className="inline-flex items-center rounded-full bg-brand-500 px-3 py-1 text-xs font-semibold text-white">
                    {produk.brand?.nama_brand || 'Glossy'}
                  </span>
                  {selectedShade && hasShadeOptions && (
                    <span className="inline-flex items-center rounded-full border border-brand-200 bg-white/90 px-3 py-1 text-xs font-semibold text-brand-600">
                      {selectedShade.nama_shade}
                    </span>
                  )}
                </div>

                <div className="flex aspect-square items-center justify-center">
                  <img
                    key={imageSrc}
                    src={imageSrc}
                    alt={selectedShade?.nama_shade || produk.nama_produk}
                    className="h-full w-full object-contain"
                    onError={handleImageError}
                  />
                </div>
              </div>

              {thumbnailImages.length > 1 && (
                <div className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-4">
                  {thumbnailImages.map((image, index) => (
                    <button
                      key={`${image}-${index}`}
                      type="button"
                      onClick={() => setImageState({ key: imageContextKey, index })}
                      className={`overflow-hidden rounded-[1.2rem] border p-3 transition ${
                        safeImageIndex === index
                          ? 'border-brand-200 bg-brand-50 shadow-[0_12px_24px_rgba(180,84,108,0.12)]'
                          : 'border-surface-200 bg-white hover:border-brand-200'
                      }`}
                    >
                      <div className="aspect-square">
                        <img
                          src={image}
                          alt={`${produk.nama_produk} ${index + 1}`}
                          className="h-full w-full object-contain"
                          onError={(event) => {
                            event.currentTarget.src = FALLBACK_PRODUCT_IMAGE
                          }}
                        />
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-col">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="inline-flex rounded-full border border-brand-200 bg-brand-50 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.22em] text-brand-600">
                    Lagi banyak dicari
                  </span>
                  <span className="inline-flex rounded-full border border-surface-200 bg-white px-3 py-1 text-[11px] font-semibold text-ink-700">
                    {produk.kategori?.nama_kategori || 'Kosmetik'}
                  </span>
                </div>

                <button
                  type="button"
                  className="inline-flex items-center gap-2 rounded-full border border-surface-200 bg-white px-4 py-2 text-sm font-semibold text-brand-600 transition hover:bg-surface-50"
                >
                  <Share2 size={16} />
                  Bagikan
                </button>
              </div>

              <h1 className="heading-display max-w-3xl sm:text-[2.75rem]">
                {produk.nama_produk}
              </h1>

              <div className="mt-4 flex flex-wrap items-center gap-4 text-sm">
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1 text-amber-400">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        size={16}
                        fill={star <= Math.round(avgRating) ? 'currentColor' : 'none'}
                      />
                    ))}
                  </div>
                  <span className="font-semibold text-ink-900">{avgRating ? avgRating.toFixed(1) : 'Baru'}</span>
                </div>
                <span className="text-ink-500">{ratingCount} ulasan</span>
                <span className="text-ink-500">Stok {displayStock}</span>
              </div>

              <div className="mt-6 rounded-[1.75rem] border border-surface-200 bg-[linear-gradient(135deg,rgba(248,242,243,0.95),rgba(255,255,255,0.98))] p-5">
                <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-ink-500">
                  {showPriceFrom ? 'Harga mulai' : 'Harga yang dipilih'}
                </p>
                <div className="mt-3 flex flex-wrap items-end gap-3">
                  <p className="price-display text-4xl">
                    {formatRp(displayPrice)}
                  </p>
                  {selectedShade && hasShadeOptions && (
                    <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-ink-700">
                      Shade {selectedShade.nama_shade}
                    </span>
                  )}
                  {!hasAnyShade && (
                    <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-ink-700">
                      Tanpa pilihan shade
                    </span>
                  )}
                  {hasShadeOptions && !selectedShade && (
                    <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-ink-700">
                      Pilih shade untuk lihat harga final
                    </span>
                  )}
                </div>
              </div>

              <div className="mt-6 grid gap-3 sm:grid-cols-3">
                {PRODUCT_BENEFITS.map((benefit) => {
                  const Icon = benefit.icon

                  return (
                    <div
                      key={benefit.title}
                      className="rounded-[1.35rem] border border-surface-200 bg-[linear-gradient(180deg,rgba(255,255,255,0.98),rgba(252,248,247,0.92))] p-4"
                    >
                      <div className={`mb-3 flex h-10 w-10 items-center justify-center rounded-full ${benefit.accent}`}>
                        <Icon size={18} />
                      </div>
                      <p className="text-sm font-bold text-ink-900">{benefit.title}</p>
                      <p className="mt-1 text-xs leading-6 text-ink-600">{benefit.description}</p>
                    </div>
                  )
                })}
              </div>

              <div className="mt-6 rounded-[1.6rem] border border-surface-200 bg-white p-5 shadow-soft">
                <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-ink-900">
                      {hasShadeOptions ? 'Pilih shade' : 'Pilihan produk'}
                    </p>
                    <p className="mt-1 text-xs text-ink-500">
                      {hasShadeOptions
                        ? `${shades.length} shade siap dipilih`
                        : hasAnyShade
                          ? 'Produk ini punya 1 shade utama dan langsung siap dibeli.'
                          : 'Produk ini dijual tanpa pilihan shade tambahan.'}
                    </p>
                  </div>

                  {selectedShade && hasShadeOptions && (
                    <div className="max-w-full rounded-full bg-brand-50 px-3 py-1.5 text-xs font-semibold text-brand-600">
                      Dipilih: {selectedShade.nama_shade}
                    </div>
                  )}
                </div>

                {hasShadeOptions ? (
                  <div className="flex flex-wrap gap-2.5">
                    {shades.map((shade) => {
                      const active = shade.id_shade === selectedShade?.id_shade

                      return (
                        <button
                          key={shade.id_shade}
                          type="button"
                          onClick={() => {
                            setSelectedShadeState({ key: productContextKey, id: shade.id_shade })
                            setQtyState({ key: productContextKey, value: 1 })
                          }}
                          className={`max-w-full rounded-2xl border px-4 py-3 text-left text-sm font-semibold transition ${
                            active
                              ? 'border-brand-200 bg-brand-50 text-brand-600 shadow-[0_12px_24px_rgba(180,84,108,0.14)]'
                              : 'border-surface-200 bg-white text-ink-800 hover:border-brand-200 hover:bg-surface-50/70'
                          }`}
                        >
                          <span className="block max-w-[11.5rem] truncate sm:max-w-none">
                            {shade.nama_shade}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                ) : (
                  <div className="body-muted rounded-[1.25rem] border border-dashed border-brand-200 bg-brand-50/60 px-4 py-4">
                    {hasAnyShade
                      ? selectedShade
                        ? `Shade ${selectedShade.nama_shade} dipilih. Stok dan harga di atas menjadi acuan pesanan.`
                        : 'Produk ini punya beberapa shade. Pilih salah satu shade untuk melihat harga final dan melanjutkan pesanan.'
                      : 'Produk ini dapat langsung dibeli tanpa memilih shade. Stok dan harga di atas menjadi acuan pesanan.'}
                  </div>
                )}
              </div>

              <div className="mt-6 rounded-[1.6rem] border border-surface-200 bg-white p-5 shadow-soft">
                <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
                  <div>
                    <p className="mb-2 text-sm font-bold text-ink-900">Atur jumlahnya</p>
                    <div className="inline-flex items-center overflow-hidden rounded-full border border-surface-200 bg-surface-50/70 shadow-inner">
                      <button
                        type="button"
                        onClick={() => setQtyState((current) => ({
                          key: productContextKey,
                          value: Math.max(1, current.key === productContextKey ? current.value - 1 : 1),
                        }))}
                        disabled={!isAvailable}
                        className="flex h-11 w-11 items-center justify-center text-brand-600 transition hover:bg-surface-100"
                      >
                        <Minus size={16} />
                      </button>
                      <span className="w-14 text-center text-base font-bold text-ink-900">{qty}</span>
                      <button
                        type="button"
                        onClick={() => setQtyState((current) => ({
                          key: productContextKey,
                          value: Math.min(displayStock, current.key === productContextKey ? current.value + 1 : 2),
                        }))}
                        disabled={!isAvailable}
                        className="flex h-11 w-11 items-center justify-center text-brand-600 transition hover:bg-surface-100"
                      >
                        <Plus size={16} />
                      </button>
                    </div>
                  </div>

                  <div className="grid flex-1 gap-3 sm:grid-cols-[0.9fr_1.1fr]">
                    <button
                      type="button"
                      onClick={handleAddCart}
                      disabled={!isAvailable}
                      className={`inline-flex items-center justify-center gap-2 rounded-full px-5 py-3.5 text-sm font-bold transition ${
                        !isAvailable
                          ? 'cursor-not-allowed bg-surface-100 text-ink-500'
                          : 'border border-brand-200 bg-brand-50 text-brand-600 hover:border-brand-300 hover:bg-brand-100'
                      }`}
                    >
                      <ShoppingCart size={16} />
                      Masuk ke keranjang
                    </button>

                    <button
                      type="button"
                      onClick={handleBuyNow}
                      disabled={!isAvailable}
                      className={`inline-flex items-center justify-center gap-2 rounded-full px-5 py-3.5 text-sm font-bold transition ${
                        !isAvailable
                          ? 'cursor-not-allowed bg-surface-200 text-white'
                          : 'bg-brand-500 text-white shadow-[0_16px_30px_rgba(180,84,108,0.24)] hover:-translate-y-0.5 hover:bg-brand-600'
                      }`}
                    >
                      Checkout sekarang
                    </button>
                  </div>
                </div>
              </div>

              <div className="mt-6 grid gap-3 rounded-[1.6rem] border border-surface-200 bg-[linear-gradient(180deg,rgba(255,255,255,0.95),rgba(252,248,247,0.92))] p-5 sm:grid-cols-2">
                <div className="rounded-[1.1rem] border border-white/70 bg-white/80 p-4">
                  <p className="mb-1 text-[11px] font-bold uppercase tracking-[0.24em] text-ink-500">
                    Kategori
                  </p>
                  <p className="text-sm font-semibold text-ink-900">
                    {produk.kategori?.nama_kategori || 'Tanpa kategori'}
                  </p>
                </div>
                <div className="rounded-[1.1rem] border border-white/70 bg-white/80 p-4">
                  <p className="mb-1 text-[11px] font-bold uppercase tracking-[0.24em] text-ink-500">
                    Brand
                  </p>
                  <p className="text-sm font-semibold text-ink-900">
                    {produk.brand?.nama_brand || 'Tanpa brand'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="mt-8 overflow-hidden rounded-[2rem] border border-surface-200 bg-white p-6 shadow-card sm:p-8">
          <div className="mb-6 flex flex-wrap gap-3 border-b border-surface-200 pb-4">
            {['deskripsi', 'informasi'].map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={`rounded-full px-5 py-2.5 text-sm font-bold capitalize transition ${
                  activeTab === tab
                    ? 'bg-brand-500 text-white shadow-[0_12px_24px_rgba(180,84,108,0.2)]'
                    : 'bg-surface-50 text-ink-500 hover:bg-surface-100'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          {activeTab === 'deskripsi' ? (
            <div className="max-w-4xl">
              <p className="text-[15px] leading-8 text-ink-700">
                {produk.deskripsi || 'Deskripsi produk belum ditambahkan.'}
              </p>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {[
                { label: 'Kategori', value: produk.kategori?.nama_kategori || 'Tanpa kategori' },
                { label: 'Brand', value: produk.brand?.nama_brand || 'Tanpa brand' },
                {
                  label: 'Pilihan shade',
                  value: hasShadeOptions ? `${shades.length} opsi` : hasAnyShade ? '1 shade utama' : 'Tidak ada',
                },
                { label: 'Stok aktif', value: `${displayStock}` },
              ].map((item) => (
                <div
                  key={item.label}
                  className="rounded-[1.25rem] border border-surface-200 bg-[linear-gradient(180deg,rgba(255,255,255,0.98),rgba(252,248,247,0.92))] p-5"
                >
                  <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.24em] text-ink-500">
                    {item.label}
                  </p>
                  <p className="text-base font-bold text-ink-900">{item.value}</p>
                </div>
              ))}
            </div>
          )}
        </section>

        {serupa.length > 0 && (
          <section className="mt-8 overflow-hidden rounded-[2rem] border border-surface-200 bg-white p-6 shadow-card sm:p-8">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="eyebrow mb-3">Pilihan serupa</p>
                  <h2 className="heading-section text-[1.7rem]">Produk lain yang bisa kamu lihat</h2>
              </div>

              <Link
                to={`/katalog?kategori=${produk.kategori?.slug || ''}`}
                className="inline-flex items-center gap-2 rounded-full border border-brand-200 bg-brand-50 px-4 py-2 text-sm font-semibold text-brand-600 transition hover:bg-brand-100"
              >
                Lihat kategori
                <ChevronRight size={15} />
              </Link>
            </div>

            <ProductGrid products={serupa} className="xl:grid-cols-4 2xl:grid-cols-4" />
          </section>
        )}

          {ulasan.length > 0 && (
            <section className="mt-8 overflow-hidden rounded-[2rem] border border-surface-200 bg-white p-6 shadow-card sm:p-8">
              <div className="mb-6 flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-surface-100 text-brand-600">
                  <Star size={18} />
                </div>
                <div>
                  <p className="eyebrow">Ulasan</p>
                <h2 className="heading-section mt-3 text-[1.7rem]">Cerita singkat dari pembeli</h2>
              </div>
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              {ulasan.slice(0, 2).map((review, index) => (
                <div
                  key={review.id || index}
                  className="rounded-[1.5rem] border border-surface-200 bg-[linear-gradient(180deg,rgba(255,255,255,0.98),rgba(252,248,247,0.92))] p-5"
                >
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <p className="text-sm font-bold text-ink-900">
                      {review.user?.name || review.pengguna?.nama || 'Glossy Customer'}
                    </p>
                    <div className="flex items-center gap-1 text-amber-400">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Star
                          key={star}
                          size={14}
                          fill={star <= Number(review.rating || 5) ? 'currentColor' : 'none'}
                        />
                      ))}
                    </div>
                  </div>
                  <p className="body-muted">
                    {review.comment || review.komentar || 'Produknya nyaman dipakai dan hasilnya sesuai ekspektasi.'}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  )
}
