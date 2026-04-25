import { Link, useNavigate } from 'react-router-dom'
import { ChevronRight, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react'
import { useCartStore } from '../store/cartStore'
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

export default function CartPage() {
  const items = useCartStore((state) => state.items)
  const removeItem = useCartStore((state) => state.removeItem)
  const updateQty = useCartStore((state) => state.updateQty)
  const getTotal = useCartStore((state) => state.getTotal)
  const navigate = useNavigate()

  const total = getTotal()
  const ongkir = total >= 99000 ? 0 : 16000
  const grandTotal = total + ongkir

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
              Yuk isi dengan produk yang lagi kamu incar biar bisa lanjut checkout tanpa muter lagi.
            </p>
            <Button as={Link} to="/katalog" size="lg" className="mt-8">
              Isi Keranjang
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
          <Link to="/" className="font-medium text-brand-600">Home</Link>
          <ChevronRight size={14} />
          <span className="font-semibold text-ink-900">Keranjang</span>
        </div>

        <section className="rounded-[2rem] border border-surface-200 bg-white p-6 shadow-card sm:p-8">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="eyebrow mb-3">Shopping cart</p>
              <h1 className="heading-display">Keranjang Belanja</h1>
              <p className="body-muted mt-3">
                {items.length} item dipilih dan siap dilanjutkan ke checkout.
              </p>
            </div>

            <Badge variant="success" className="px-4 py-2 text-sm">
              {total >= 99000 ? 'Gratis ongkir aktif' : 'Tambah belanja agar gratis ongkir'}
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
                        <Badge variant="neutral">Beauty item</Badge>
                        {item.nama_shade && <Badge variant="primary">{item.nama_shade}</Badge>}
                      </div>

                      <Link to={`/produk/${item.slug}`} className="mt-3 block text-lg font-bold text-ink-900 transition hover:text-brand-600">
                        {item.nama_produk}
                      </Link>
                      <p className="price-display mt-3 text-[2rem]">{formatRp(item.harga)}</p>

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
                            toast.success('Item dihapus')
                          }}
                          className="inline-flex items-center gap-2 text-sm font-semibold text-brand-600 transition hover:text-brand-700"
                        >
                          <Trash2 size={15} />
                          Hapus
                        </button>
                      </div>
                    </div>

                    <div className="flex min-w-[8rem] flex-col items-end justify-between">
                      <div className="text-right">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-ink-500">Subtotal</p>
                        <p className="mt-2 font-display text-2xl font-bold text-ink-900">
                          {formatRp(item.harga * item.jumlah)}
                        </p>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>

            <aside className="rounded-[1.75rem] border border-surface-200 bg-surface-50 p-5 shadow-soft lg:sticky lg:top-24">
              <p className="eyebrow mb-3">Order summary</p>
              <h2 className="heading-section text-[1.7rem]">Ringkasan Pesanan</h2>

              <div className="mt-6 space-y-3 rounded-[1.5rem] border border-surface-200 bg-white p-5">
                <SummaryRow label="Subtotal" value={formatRp(total)} />
                <SummaryRow
                  label="Ongkos kirim"
                  value={ongkir === 0 ? 'Gratis' : formatRp(ongkir)}
                  valueClassName={ongkir === 0 ? 'text-emerald-600' : ''}
                />
                <SummaryRow label="Jumlah item" value={`${items.length}`} />
              </div>

              <div className="mt-4 rounded-[1.5rem] bg-[linear-gradient(135deg,rgba(248,242,243,0.95),rgba(255,255,255,0.98))] p-5">
                <div className="flex items-end justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-ink-500">Total bayar</p>
                    <p className="price-display mt-2">
                      {formatRp(grandTotal)}
                    </p>
                  </div>
                </div>
              </div>

              <Button
                onClick={() => navigate('/checkout')}
                size="lg"
                className="mt-6 w-full"
                iconRight={<ChevronRight size={16} />}
              >
                Lanjut ke Checkout
              </Button>

              <Button
                as={Link}
                to="/katalog"
                variant="secondary"
                size="lg"
                className="mt-3 w-full"
                iconLeft={<ShoppingBag size={16} />}
              >
                Lanjut Belanja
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
    <div className="flex items-center justify-between gap-3 text-sm">
      <span className="text-ink-600">{label}</span>
      <span className={`font-semibold text-ink-900 ${valueClassName}`.trim()}>
        {value}
      </span>
    </div>
  )
}
