import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Heart, ShoppingCart } from 'lucide-react'
import toast from 'react-hot-toast'
import { useCartStore } from '../../store/cartStore'
import { useAuthStore } from '../../store/authStore'
import { orderProductShades } from '../../data/productImageMap'
import {
  FALLBACK_PRODUCT_IMAGE,
  resolveProductImageCandidates,
} from '../../utils/productImageResolver'
import Badge from '../ui/Badge'
import Button from '../ui/Button'

const formatRp = (n) => 'Rp ' + Number(n).toLocaleString('id-ID')

export default function ProductCard({ produk }) {
  const [wished, setWished] = useState(false)
  const [adding, setAdding] = useState(false)
  const [selectedShadeId, setSelectedShadeId] = useState(null)
  const [imageState, setImageState] = useState({ key: '', index: 0 })
  const addItem = useCartStore((state) => state.addItem)
  const isLogin = useAuthStore((state) => state.isLoggedIn?.() ?? !!state.user)

  const shades = Array.isArray(produk?.shades || produk?.shade_produk)
    ? orderProductShades(produk?.nama_produk, produk?.shades || produk?.shade_produk).filter(Boolean)
    : []
  const hasAnyShade = shades.length > 0
  const hasShadeOptions = shades.length > 1
  const selectedShade = hasShadeOptions
    ? shades.find((shade) => shade.id_shade === selectedShadeId) || null
    : shades[0] || null
  const displayPrice = selectedShade?.harga ?? produk?.harga_mulai ?? produk?.harga ?? 0
  const displayStock = selectedShade?.stok ?? produk?.stok ?? 0
  const showPriceFrom = !selectedShadeId && Boolean(produk?.punya_variasi_harga)
  const imageCandidates = resolveProductImageCandidates(produk, selectedShade)
  const displayImages = imageCandidates.filter((image) => image !== FALLBACK_PRODUCT_IMAGE)
  const imageContextKey = `${produk?.id_produk || 'product'}:${selectedShade?.id_shade || 'default'}`
  const imageIndex = imageState.key === imageContextKey ? imageState.index : 0
  const safeImageIndex = Math.min(imageIndex, Math.max(displayImages.length - 1, 0))
  const imageSrc = displayImages[safeImageIndex] || FALLBACK_PRODUCT_IMAGE

  if (!produk) return null

  const handleAddCart = (event) => {
    event.preventDefault()
    event.stopPropagation()

    if (!isLogin) {
      toast.error('Login terlebih dahulu untuk menambahkan produk ke keranjang.')
      return
    }

    if (hasShadeOptions && !selectedShade) {
      toast('Pilih shade dulu dari halaman detail produk.')
      return
    }

    setAdding(true)
    addItem(
      {
        ...produk,
        harga: displayPrice,
        foto_utama: selectedShade?.foto_utama || produk?.foto_utama,
      },
      selectedShade,
      1
    )

    toast.success(
      selectedShade?.nama_shade
        ? `${selectedShade.nama_shade} sudah masuk ke keranjang`
        : `${produk.nama_produk} sudah masuk ke keranjang`
    )

    window.setTimeout(() => setAdding(false), 900)
  }

  const handleImageError = () => {
    setImageState((current) => {
      const currentIndex = current.key === imageContextKey ? current.index : 0
      const nextIndex = currentIndex < displayImages.length - 1 ? currentIndex + 1 : currentIndex

      return {
        key: imageContextKey,
        index: nextIndex,
      }
    })
  }

  return (
    <Link to={`/produk/${produk.slug}`} className="block h-full no-underline">
      <article className="group flex h-full flex-col overflow-hidden rounded-[1.65rem] border border-surface-200 bg-white shadow-soft transition duration-300 hover:-translate-y-1.5 hover:shadow-card">
        <div className="relative overflow-hidden border-b border-surface-100 bg-[radial-gradient(circle_at_top,_rgba(255,255,255,0.98),_rgba(252,248,247,0.94)_52%,_rgba(243,236,234,0.88))]">
          <button
            type="button"
            onClick={(event) => {
              event.preventDefault()
              event.stopPropagation()
              setWished((value) => !value)
            }}
            className={`absolute right-4 top-4 z-20 flex h-10 w-10 items-center justify-center rounded-full border transition ${
              wished
                ? 'border-brand-200 bg-brand-50 text-brand-600 shadow-[0_14px_24px_rgba(180,84,108,0.16)]'
                : 'border-white/70 bg-white/85 text-ink-500 shadow-[0_10px_22px_rgba(43,37,39,0.08)] backdrop-blur'
            }`}
            aria-label={wished ? 'Hapus dari wishlist' : 'Tambah ke wishlist'}
          >
            <Heart size={16} fill={wished ? 'currentColor' : 'none'} />
          </button>

          <div className="absolute inset-x-8 top-6 h-16 rounded-full bg-white/70 blur-3xl" />

          <div className="relative aspect-square p-5">
            <img
              src={imageSrc}
              alt={selectedShade?.nama_shade || produk.nama_produk}
              loading="lazy"
              decoding="async"
              className="h-full w-full object-contain transition duration-500 group-hover:scale-[1.04]"
              onError={handleImageError}
            />
          </div>

          <div className="absolute bottom-4 left-4 flex max-w-[calc(100%-2rem)] flex-wrap gap-2 pr-2">
            <Badge variant="neutral">{produk.kategori?.nama_kategori || 'Kosmetik'}</Badge>
            <Badge variant={displayStock > 0 ? 'success' : 'danger'}>
              {displayStock > 0 ? `Stok ${displayStock}` : 'Habis'}
            </Badge>
          </div>
        </div>

        <div className="flex flex-1 flex-col gap-4 p-4">
          <div className="space-y-2">
            {produk.brand?.nama_brand && (
              <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-brand-400">
                {produk.brand.nama_brand}
              </p>
            )}

            <h3 className="line-clamp-2 min-h-12 text-[15px] font-semibold leading-6 text-ink-900">
              {produk.nama_produk}
            </h3>
          </div>

          <div className="min-h-[4.25rem] space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-ink-500">
              {hasShadeOptions ? 'Shade' : 'Pilihan'}
            </p>

            {hasShadeOptions ? (
              <div className="flex flex-wrap gap-2">
                {shades.slice(0, 3).map((shade) => {
                  const isActive = shade.id_shade === selectedShade?.id_shade

                  return (
                    <button
                      key={shade.id_shade}
                      type="button"
                      title={shade.nama_shade}
                      onClick={(event) => {
                        event.preventDefault()
                        event.stopPropagation()
                        setSelectedShadeId(shade.id_shade)
                      }}
                      className={`max-w-full rounded-full border px-3 py-1.5 text-[11px] font-semibold transition ${
                        isActive
                          ? 'border-brand-200 bg-brand-50 text-brand-600 shadow-[0_10px_20px_rgba(180,84,108,0.12)]'
                          : 'border-surface-200 bg-white text-ink-700 hover:border-brand-200 hover:bg-surface-50/60'
                      }`}
                    >
                      <span className="block max-w-[9.2rem] truncate">{shade.nama_shade}</span>
                    </button>
                  )
                })}
              </div>
            ) : (
              <p className="text-sm text-ink-500">
                {hasAnyShade
                  ? `Shade ${selectedShade?.nama_shade || 'default'} terpilih.`
                  : 'Produk ini dapat dipilih tanpa shade.'}
              </p>
            )}
          </div>

          <div className="mt-auto">
            <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.22em] text-ink-500">
              {showPriceFrom ? 'Harga mulai' : 'Harga'}
            </p>
            <p className="font-['Playfair_Display'] text-2xl font-bold leading-none text-brand-600">
              {formatRp(displayPrice)}
            </p>
          </div>

          <Button
            onClick={handleAddCart}
            disabled={displayStock === 0}
            className={`w-full ${displayStock === 0 ? 'pointer-events-none border-0 bg-surface-100 text-ink-500 shadow-none hover:translate-y-0 hover:shadow-none' : ''}`}
            iconLeft={<ShoppingCart size={15} />}
          >
            {displayStock === 0 ? 'Stok habis' : hasShadeOptions && !selectedShade ? 'Pilih shade dulu' : adding ? 'Sudah masuk' : 'Masuk ke keranjang'}
          </Button>
        </div>
      </article>
    </Link>
  )
}
