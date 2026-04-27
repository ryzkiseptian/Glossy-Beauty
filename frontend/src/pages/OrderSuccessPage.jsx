import { useEffect, useMemo, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { CheckCircle2, Clock3, Copy, CreditCard, Gift, Package, ReceiptText, RefreshCw } from 'lucide-react'
import toast from 'react-hot-toast'
import { getMidtransPaymentStatus, getPesananDetail } from '../services/checkout'
import Button from '../components/ui/Button'
import Badge from '../components/ui/Badge'
import PageContainer from '../components/ui/PageContainer'
import SurfaceCard from '../components/ui/SurfaceCard'
import { PageLoader } from '../components/ui/PageState'
import { FALLBACK_PRODUCT_IMAGE, resolveProductImage } from '../utils/productImageResolver'
import { openMidtransPayment } from '../utils/openMidtransPayment'

const formatRp = (n) => 'Rp ' + Number(n).toLocaleString('id-ID')

const PAYMENT_COPY = {
  paid: {
    eyebrow: 'Pembayaran masuk',
    title: 'Pembayaran berhasil dikonfirmasi',
    description: 'Pesananmu sudah aman dan siap diproses oleh tim kami.',
  },
  pending: {
    eyebrow: 'Menunggu pembayaran',
    title: 'Tinggal selesaikan pembayarannya',
    description: 'Pesananmu sudah dibuat. Setelah dibayar, pesanan langsung lanjut diproses.',
  },
  failed: {
    eyebrow: 'Pembayaran belum selesai',
    title: 'Pembayaran belum berhasil',
    description: 'Pesanan tetap tercatat dan kamu masih bisa lanjutkan pembayaran dari halaman ini.',
  },
}

const PAYMENT_STATUS_BADGE = {
  unpaid: { label: 'Belum dibayar', variant: 'danger' },
  pending: { label: 'Menunggu pembayaran', variant: 'primary' },
  paid: { label: 'Sudah dibayar', variant: 'success' },
  failed: { label: 'Pembayaran gagal', variant: 'danger' },
  refunded: { label: 'Dana dikembalikan', variant: 'neutral' },
}

const ORDER_STATUS_BADGE = {
  pending: { label: 'Menunggu pembayaran', variant: 'danger' },
  paid: { label: 'Siap diproses', variant: 'success' },
  processing: { label: 'Sedang diproses', variant: 'neutral' },
  shipped: { label: 'Dalam pengiriman', variant: 'primary' },
  delivered: { label: 'Sudah diterima', variant: 'success' },
  cancelled: { label: 'Dibatalkan', variant: 'danger' },
  cancel: { label: 'Dibatalkan', variant: 'danger' },
  failed: { label: 'Pembayaran gagal', variant: 'danger' },
}

const resolvePendingHelp = (channel) => {
  const normalized = typeof channel === 'string' ? channel.toLowerCase() : ''

  if (normalized.includes('qris')) {
    return 'Buka kembali halaman pembayaran lalu scan QRIS sebelum masa bayar berakhir.'
  }

  if (normalized.includes('virtual account') || normalized.includes('bill payment')) {
    return 'Buka kembali halaman pembayaran untuk melihat nomor VA atau kode bayar, lalu selesaikan dari mobile banking atau ATM.'
  }

  if (normalized.includes('gopay') || normalized.includes('shopeepay') || normalized.includes('akulaku')) {
    return 'Lanjutkan pembayaran dari wallet atau aplikasi terkait setelah membuka ulang halaman pembayaran.'
  }

  return 'Jika jendela pembayaran tertutup, kamu bisa membukanya kembali dari tombol di bawah tanpa membuat pesanan baru.'
}

export default function OrderSuccessPage() {
  const { kode } = useParams()
  const [paying, setPaying] = useState(false)

  const { data: pesanan, isLoading, refetch, isFetching } = useQuery({
    queryKey: ['pesanan', kode],
    queryFn: () => getPesananDetail(kode),
  })

  const paymentState = useMemo(() => {
    if (pesanan?.status_bayar === 'paid') return 'paid'
    if (pesanan?.status_bayar === 'pending' || pesanan?.status_bayar === 'unpaid') return 'pending'
    return 'failed'
  }, [pesanan?.status_bayar])

  const copy = PAYMENT_COPY[paymentState]
  const canContinueMidtrans = pesanan?.gateway_pembayaran === 'Midtrans' && paymentState !== 'paid'
  const paymentBadge = PAYMENT_STATUS_BADGE[pesanan?.status_bayar] || PAYMENT_STATUS_BADGE.unpaid
  const orderBadge = ORDER_STATUS_BADGE[pesanan?.status_pesanan] || ORDER_STATUS_BADGE.pending
  const pendingHelp = resolvePendingHelp(pesanan?.channel_pembayaran)

  useEffect(() => {
    if (!canContinueMidtrans || !pesanan?.kode_midtrans) {
      return undefined
    }

    let cancelled = false

    const syncPaymentStatus = async () => {
      try {
        await getMidtransPaymentStatus(pesanan.kode_midtrans)

        if (!cancelled) {
          await refetch()
        }
      } catch (error) {
        if (!cancelled) {
          console.error('[OrderSuccessPage][syncPaymentStatus]', error)
        }
      }
    }

    syncPaymentStatus()
    const timer = window.setInterval(syncPaymentStatus, 10000)

    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [canContinueMidtrans, pesanan?.kode_midtrans, refetch])

  const handleContinuePayment = async () => {
    if (!pesanan?.kode_pesanan || !pesanan?.kode_midtrans || paying) return

    setPaying(true)

    try {
      await openMidtransPayment({
        orderId: pesanan.kode_pesanan,
        callbacks: {
          onSuccess: async () => {
            toast.success('Pembayaran berhasil dikonfirmasi')
            await getMidtransPaymentStatus(pesanan.kode_midtrans)
            await refetch()
          },
          onPending: async () => {
            toast.success('Pembayaranmu masih menunggu diselesaikan')
            await getMidtransPaymentStatus(pesanan.kode_midtrans)
            await refetch()
          },
          onError: async () => {
            toast.error('Pembayaran belum berhasil. Coba lagi.')
            await getMidtransPaymentStatus(pesanan.kode_midtrans)
            await refetch()
          },
          onClose: () => {
            toast('Kamu bisa lanjutkan pembayaran kapan saja dari halaman ini.')
          },
        },
      })
    } catch (error) {
      toast.error(error.response?.data?.message || error.message || 'Belum bisa membuka pembayaran')
    } finally {
      setPaying(false)
    }
  }

  const handleCopyOrderCode = async () => {
    if (!kode) return

    try {
      await navigator.clipboard.writeText(kode)
      toast.success('Nomor pesanan berhasil disalin')
    } catch {
      toast.error('Nomor pesanan belum bisa disalin dari browser ini')
    }
  }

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
                {paymentState === 'paid' ? <CheckCircle2 size={22} /> : <Clock3 size={22} />}
              </div>
              <div className="text-center sm:text-left">
                <p className="eyebrow">{copy.eyebrow}</p>
                <p className="font-display text-2xl font-bold text-ink-900">{copy.title}</p>
                <p className="mt-2 text-sm text-ink-600">{copy.description}</p>
              </div>
            </div>

            <div className="mt-8 rounded-card border border-brand-100 bg-brand-50/80 px-5 py-4 text-center">
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-ink-500">Nomor pesanan</p>
              <p className="mt-3 font-display text-3xl font-bold text-brand-500">{kode}</p>
              <div className="mt-4 flex justify-center">
                <Button variant="secondary" size="sm" onClick={handleCopyOrderCode} iconLeft={<Copy size={14} />}>
                  Salin nomor pesanan
                </Button>
              </div>
            </div>

            {paymentState === 'pending' && (
              <div className="mt-6 rounded-card border border-surface-200 bg-white px-5 py-4">
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 flex h-10 w-10 items-center justify-center rounded-full bg-brand-50 text-brand-500">
                    <Clock3 size={18} />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-ink-900">Langkah berikutnya</p>
                    <p className="mt-2 text-sm leading-6 text-ink-600">{pendingHelp}</p>
                    <p className="mt-2 text-xs font-medium text-ink-500">
                      Status pembayaran akan dicek ulang otomatis selama halaman ini terbuka.
                    </p>
                  </div>
                </div>
              </div>
            )}

            <div className="mt-8">
              <div className="mb-4 flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-surface-100 text-brand-500">
                  <ReceiptText size={18} />
                </div>
                <div>
                <p className="eyebrow">Ringkasan</p>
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
              {canContinueMidtrans && (
                <Button
                  size="lg"
                  className="flex-1"
                  onClick={handleContinuePayment}
                  disabled={paying || isFetching}
                  iconLeft={<CreditCard size={16} />}
                >
                  {paying ? 'Membuka pembayaran...' : 'Pilih / lanjutkan pembayaran'}
                </Button>
              )}
              <Button
                variant="secondary"
                size="lg"
                className="flex-1"
                onClick={() => refetch()}
                disabled={isFetching}
                iconLeft={<RefreshCw size={16} />}
              >
                {isFetching ? 'Mengecek status...' : 'Cek status'}
              </Button>
              <Button as={Link} to="/pesanan" size="lg" className="flex-1" iconLeft={<Package size={16} />}>
                Lihat pesanan
              </Button>
              <Button as={Link} to="/" variant="secondary" size="lg" className="flex-1">
                Lanjut belanja
              </Button>
            </div>
          </SurfaceCard>

          <div className="grid gap-6">
            <SurfaceCard variant="soft" className="p-6">
              <p className="eyebrow">Detail pembayaran</p>
              <h2 className="mt-2 font-display text-2xl font-bold text-ink-900">Pembayaranmu tercatat</h2>

              <div className="mt-5 space-y-3 rounded-card border border-brand-100 bg-white p-5">
                <SummaryRow label="Total pembayaran" value={formatRp(pesanan?.total_harga || 0)} accent />
                <SummaryRow label="Gateway pembayaran" value={pesanan?.gateway_pembayaran || '-'} />
                <SummaryRow label="Metode dipilih" value={pesanan?.channel_pembayaran || '-'} />
                <SummaryRow label="Kurir" value={`${pesanan?.kurir || '-'} ${pesanan?.layanan_kurir || ''}`.trim()} />
                <SummaryBadgeRow label="Status pesanan" badge={orderBadge} />
                <SummaryBadgeRow label="Status bayar" badge={paymentBadge} />
              </div>
            </SurfaceCard>

            <SurfaceCard variant="dark" className="p-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="eyebrow !text-brand-200">Bonus</p>
                  <h2 className="mt-2 font-display text-3xl font-bold">Voucher buat belanja berikutnya</h2>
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

function SummaryBadgeRow({ label, badge }) {
  return (
    <div className="flex items-center justify-between gap-4 text-sm">
      <span className="text-ink-600">{label}</span>
      <Badge variant={badge.variant}>{badge.label}</Badge>
    </div>
  )
}
