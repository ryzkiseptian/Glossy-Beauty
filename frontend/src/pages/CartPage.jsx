import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ChevronRight, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react'
import { useCartStore } from '../store/cartStore'
import { validateCartItems } from '../services/checkout'
import toast from 'react-hot-toast'
import PageContainer from '../components/ui/PageContainer'
import Button from '../components/ui/Button'
import Badge from '../components/ui/Badge'
import { resolveProductImage } from '../utils/productImageResolver'

const formatRp = (n) => 'Rp ' + Number(n).toLocaleString('id-ID')

const toCartProduct = (item) => ({
  nama_produk: item.nama_produk,
  foto_utama: item.foto,
  slug: item.slug,
})

const toCartShade = (item) => (
  item.nama_shade
    ? { nama_shade: item.nama_shade, foto_utama: item.foto }
    : null
)

const buildCartSignature = (items) => JSON.stringify(
  (items || []).map((item) => ({
    id_produk: item.id_produk,
    id_shade: item.id_shade,
    jumlah: item.jumlah,
    harga: item.harga,
    stok_tersedia: item.stok_tersedia,
  }))
)

export default function CartPage() {
  const items = useCartStore((state) => state.items)
  const removeItem = useCartStore((state) => state.removeItem)
  const replaceItems = useCartStore((state) => state.replaceItems)
  const updateQty = useCartStore((state) => state.updateQty)
  const getTotal = useCartStore((state) => state.getTotal)
  const navigate = useNavigate()
  const [validatingCart, setValidatingCart] = useState(false)
  const lastValidatedSignatureRef = useRef('')

  const total = getTotal()

  useEffect(() => {
    if (items.length === 0) {
      lastValidatedSignatureRef.current = ''
      setValidatingCart(false)
      return
    }

    const currentSignature = buildCartSignature(items)

    if (currentSignature === lastValidatedSignatureRef.current) {
      return
    }

    let cancelled = false

    const syncCart = async () => {
      setValidatingCart(true)

      try {
        const result = await validateCartItems(items)

        if (cancelled) return

        const validatedSignature = buildCartSignature(result.items)

        if (validatedSignature !== currentSignature) {
          replaceItems(result.items)
          lastValidatedSignatureRef.current = validatedSignature

          if (result.items.length === 0) {
            toast.error('Keranjang diperbarui karena item yang dipilih sudah tidak tersedia.')
          } else {
            toast('Keranjang disesuaikan dengan stok dan harga terbaru.')
          }

          return
        }

        lastValidatedSignatureRef.current = currentSignature
      } catch (error) {
        if (!cancelled) {
          toast.error(error.response?.data?.message || 'Keranjang belum bisa disinkronkan sekarang.')
        }
      } finally {
        if (!cancelled) {
          setValidatingCart(false)
        }
      }
    }

    syncCart()

    return () => {
      cancelled = true
    }
  }, [items, replaceItems])

  if (items.length === 0) {
    return (
      <div className="min-h-screen bg-[linear-gradient(180deg,#fcf8f7_0%,#fffdfc_30%,#f3ecea_100%)] py-14">
        <PageContainer>
          <div className="mx-auto max-w-2xl rounded-[2rem] border border-surface-200 bg-white px-8 py-16 text-center shadow-card">
            <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-surface-100 text-brand-600">
              <ShoppingBag size={30} />
            </div>
            <h1 className="heading-display">Keranjangmu masih kosong</h1>
            <p className="body-muted mx-auto mt-4 max-w-md">
              Tambahkan produk ke keranjang untuk melanjutkan checkout.
            </p>
            <Button as={Link} to="/katalog" size="lg" className="mt-8">
              Mulai belanja
            </Button>
          </div>
        </PageContainer>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[linear-gradient(180deg,#fcf8f7_0%,#fffdfc_30%,#f3ecea_100%)] pb-16">
      <PageContainer className="pt-8">
        <div className="mb-6 flex flex-wrap items-center gap-2 text-sm text-ink-500">
          <Link to="/" className="font-medium text-brand-600">Beranda</Link>
          <ChevronRight size={14} />
          <span className="font-semibold text-ink-900">Keranjang</span>
        </div>

        <section className="rounded-[2rem] border border-surface-200 bg-white p-6 shadow-card sm:p-8">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="eyebrow mb-3">Keranjang</p>
              <h1 className="heading-display">Keranjang belanja</h1>
              <p className="body-muted mt-3">
                {items.length} item siap kamu cek sebelum lanjut ke checkout.
              </p>
            </div>

            <Badge variant="success" className="px-4 py-2 text-sm max-sm:w-full max-sm:justify-center">
              {validatingCart ? 'Menyelaraskan stok terbaru...' : 'Ongkir final dihitung saat checkout'}
            </Badge>
          </div>

          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
            <div className="space-y-4">
              {items.map((item) => {
                const imageSrc = resolveProductImage(toCartProduct(item), toCartShade(item))

                return (
                  <div
                    key={`${item.id_produk}-${item.id_shade}`}
                    className="grid gap-4 rounded-[1.75rem] border border-surface-200 bg-[linear-gradient(180deg,rgba(255,255,255,0.98),rgba(252,248,247,0.92))] p-4 shadow-soft sm:grid-cols-[6rem_minmax(0,1fr)_auto]"
                  >
                    <Link
                      to={`/produk/${item.slug}`}
                      className="overflow-hidden rounded-[1.25rem] bg-white p-3 shadow-inner"
                    >
                      <div className="aspect-square">
                        <img src={imageSrc} alt={item.nama_produk} className="h-full w-full object-contain" />
                      </div>
                    </Link>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="neutral">Item pilihan</Badge>
                        {item.nama_shade && <Badge variant="primary">{item.nama_shade}</Badge>}
                      </div>

                      <Link to={`/produk/${item.slug}`} className="mt-3 block text-lg font-bold text-ink-900 transition hover:text-brand-600">
                        {item.nama_produk}
                      </Link>
                      <p className="price-display mt-3 break-words text-[1.8rem] sm:text-[2rem]">{formatRp(item.harga)}</p>

                      <div className="mt-4 flex flex-wrap items-center gap-3">
                        <div className="inline-flex items-center overflow-hidden rounded-full border border-surface-200 bg-white">
                          <button
                            type="button"
                            onClick={() => updateQty(item.id_produk, item.id_shade, item.jumlah - 1)}
                            className="flex h-10 w-10 items-center justify-center text-brand-600 transition hover:bg-surface-50"
                          >
                            <Minus size={15} />
                          </button>
                          <span className="w-12 text-center text-sm font-bold text-ink-900">{item.jumlah}</span>
                          <button
                            type="button"
                            onClick={() => updateQty(item.id_produk, item.id_shade, item.jumlah + 1)}
                            className="flex h-10 w-10 items-center justify-center text-brand-600 transition hover:bg-surface-50"
                          >
                            <Plus size={15} />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            removeItem(item.id_produk, item.id_shade)
                            toast.success('Item berhasil dihapus')
                          }}
                          className="inline-flex items-center gap-2 text-sm font-semibold text-brand-600 transition hover:text-brand-700"
                        >
                          <Trash2 size={15} />
                          Hapus
                        </button>
                      </div>
                    </div>

                    <div className="flex min-w-[8rem] flex-col justify-between sm:items-end">
                      <div className="text-left sm:text-right">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-ink-500">Subtotal</p>
                        <p className="mt-2 break-words font-display text-2xl font-bold text-ink-900">
                          {formatRp(item.harga * item.jumlah)}
                        </p>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>

            <aside className="rounded-[1.75rem] border border-surface-200 bg-surface-50 p-5 shadow-soft lg:sticky lg:top-24">
              <p className="eyebrow mb-3">Ringkasan</p>
              <h2 className="heading-section text-[1.7rem]">Ringkasan belanja</h2>

              <div className="mt-6 space-y-3 rounded-[1.5rem] border border-surface-200 bg-white p-5">
                <SummaryRow label="Subtotal" value={formatRp(total)} />
                <SummaryRow
                  label="Ongkos kirim"
                  value="Dihitung setelah alamat dan kurir dipilih"
                />
                <SummaryRow label="Jumlah item" value={`${items.length}`} />
              </div>

              <div className="mt-4 rounded-[1.5rem] bg-[linear-gradient(135deg,rgba(248,242,243,0.95),rgba(255,255,255,0.98))] p-5">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-ink-500">Subtotal sementara</p>
                    <p className="price-display mt-2 break-words">
                      {formatRp(total)}
                    </p>
                  </div>
                </div>
              </div>

              <Button
                onClick={() => navigate('/checkout')}
                size="lg"
                className="mt-6 w-full"
                iconRight={<ChevronRight size={16} />}
                disabled={validatingCart}
              >
                {validatingCart ? 'Menyelaraskan keranjang...' : 'Lanjut ke checkout'}
              </Button>

              <Button
                as={Link}
                to="/katalog"
                variant="secondary"
                size="lg"
                className="mt-3 w-full"
                iconLeft={<ShoppingBag size={16} />}
              >
                Lanjut belanja
              </Button>
            </aside>
          </div>
        </section>
      </PageContainer>
    </div>
  )
}

function SummaryRow({ label, value, valueClassName = '' }) {
  return (
    <div className="flex flex-col gap-1 text-sm sm:flex-row sm:items-center sm:justify-between sm:gap-3">
      <span className="text-ink-600">{label}</span>
      <span className={`break-words font-semibold text-ink-900 sm:text-right ${valueClassName}`.trim()}>
        {value}
      </span>
    </div>
  )
}
