import { useParams, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { CheckCircle2, Gift, Package, ReceiptText } from 'lucide-react'
import { getPesananDetail } from '../services/checkout'
import Button from '../components/ui/Button'
import PageContainer from '../components/ui/PageContainer'
import SurfaceCard from '../components/ui/SurfaceCard'
import { PageLoader } from '../components/ui/PageState'
import { FALLBACK_PRODUCT_IMAGE, resolveProductImage } from '../utils/productImageResolver'

const formatRp = (n) => 'Rp ' + Number(n).toLocaleString('id-ID')

export default function OrderSuccessPage() {
  const { kode } = useParams()

  const { data: pesanan, isLoading } = useQuery({
    queryKey: ['pesanan', kode],
    queryFn: () => getPesananDetail(kode),
  })

  if (isLoading) {
    return <PageLoader label="Memuat detail pesanan..." />
  }

  return (
    <div className="page-shell py-12">
      <PageContainer>
        <div className="mx-auto grid max-w-5xl gap-6 xl:grid-cols-[1.1fr_0.9fr]">
          <SurfaceCard className="px-6 py-8 sm:px-8">
            <div className="flex items-center justify-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-500 text-white shadow-card">
                <CheckCircle2 size={22} />
              </div>
              <div className="text-center sm:text-left">
                <p className="eyebrow">Order Confirmed</p>
                <p className="font-display text-2xl font-bold text-ink-900">Pesanan berhasil dibuat</p>
              </div>
            </div>

            <div className="mt-8 rounded-card border border-brand-100 bg-brand-50/80 px-5 py-4 text-center">
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-ink-500">Nomor pesanan</p>
              <p className="mt-3 font-display text-3xl font-bold text-brand-500">{kode}</p>
            </div>

            <div className="mt-8">
              <div className="mb-4 flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-surface-100 text-brand-500">
                  <ReceiptText size={18} />
                </div>
                <div>
                  <p className="eyebrow">Order Summary</p>
                  <h2 className="mt-1 text-xl font-bold text-ink-900">Ringkasan pembelian</h2>
                </div>
              </div>

              <div className="space-y-3">
                {(pesanan?.detail || []).map((item) => {
                  const imageSrc = resolveProductImage(
                    item.produk || { nama_produk: item.nama_produk, foto_utama: item.foto_produk, foto_url: item.foto_url }
                  )

                  return (
                    <div
                      key={item.id || `${item.id_produk}-${item.nama_produk}`}
                      className="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-4 rounded-card border border-brand-100 bg-surface-50 p-4"
                    >
                      <div className="overflow-hidden rounded-[1.15rem] bg-white p-2 shadow-soft">
                        <div className="aspect-square">
                          <img
                            src={imageSrc}
                            alt={item.nama_produk}
                            className="h-full w-full object-contain"
                            onError={(event) => {
                              event.currentTarget.src = FALLBACK_PRODUCT_IMAGE
                            }}
                          />
                        </div>
                      </div>

                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-ink-900">{item.nama_produk}</p>
                        {item.nama_shade && <p className="mt-1 text-xs font-semibold text-brand-500">{item.nama_shade}</p>}
                        <div className="mt-2 flex items-center justify-between gap-3 text-sm text-ink-600">
                          <span>x{item.jumlah}</span>
                          <span className="font-semibold text-ink-900">{formatRp(item.subtotal)}</span>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button as={Link} to="/pesanan" size="lg" className="flex-1" iconLeft={<Package size={16} />}>
                Lacak Pesanan
              </Button>
              <Button as={Link} to="/" variant="secondary" size="lg" className="flex-1">
                Lanjut Belanja
              </Button>
            </div>
          </SurfaceCard>

          <div className="grid gap-6">
            <SurfaceCard variant="soft" className="p-6">
              <p className="eyebrow">Payment Detail</p>
              <h2 className="mt-2 font-display text-2xl font-bold text-ink-900">Pembayaran tercatat</h2>

              <div className="mt-5 space-y-3 rounded-card border border-brand-100 bg-white p-5">
                <SummaryRow label="Total pembayaran" value={formatRp(pesanan?.total_harga || 0)} accent />
                <SummaryRow label="Metode bayar" value={(pesanan?.metode_bayar || '-').toUpperCase()} />
                <SummaryRow label="Kurir" value={`${pesanan?.kurir || '-'} ${pesanan?.layanan_kurir || ''}`.trim()} />
                <SummaryRow label="Status pesanan" value={pesanan?.status_pesanan || '-'} />
              </div>
            </SurfaceCard>

            <SurfaceCard variant="dark" className="p-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="eyebrow !text-brand-200">Bonus</p>
                  <h2 className="mt-2 font-display text-3xl font-bold">Voucher belanja berikutnya</h2>
                  <p className="mt-3 text-sm leading-7 text-white/80">
                    Simpan kode ini untuk pembelian selanjutnya dengan minimum belanja Rp 50.000.
                  </p>
                </div>
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white/10 text-brand-200">
                  <Gift size={20} />
                </div>
              </div>

              <div className="mt-6 rounded-card border border-white/10 bg-white/8 px-5 py-4">
                <div className="flex items-end justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.24em] text-white/60">Kode promo</p>
                    <p className="mt-2 font-display text-3xl font-bold text-brand-200">GLOSSY10</p>
                  </div>
                  <p className="font-display text-4xl font-bold text-white">10%</p>
                </div>
              </div>
            </SurfaceCard>
          </div>
        </div>
      </PageContainer>
    </div>
  )
}

function SummaryRow({ label, value, accent = false }) {
  return (
    <div className="flex items-center justify-between gap-4 text-sm">
      <span className="text-ink-600">{label}</span>
      <span className={accent ? 'font-display text-2xl font-bold text-brand-500' : 'font-semibold text-ink-900'}>
        {value}
      </span>
    </div>
  )
}
