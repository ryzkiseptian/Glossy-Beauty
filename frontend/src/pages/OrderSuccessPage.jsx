import { useEffect, useMemo, useRef, useState } from 'react'
import { useParams, Link, useLocation, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { CheckCircle2, Clock3, Copy, CreditCard, Gift, Package, ReceiptText, RefreshCw, ShoppingCart, Truck } from 'lucide-react'
import toast from 'react-hot-toast'
import { getMidtransPaymentStatus, getPesananDetail } from '../services/checkout'
import Button from '../components/ui/Button'
import Badge from '../components/ui/Badge'
import PageContainer from '../components/ui/PageContainer'
import SurfaceCard from '../components/ui/SurfaceCard'
import { PageLoader } from '../components/ui/PageState'
import { FALLBACK_PRODUCT_IMAGE, resolveProductImage } from '../utils/productImageResolver'
import { openMidtransPayment } from '../utils/openMidtransPayment'
import { getOrderStatusMeta, getPaymentStatusMeta, isOutstandingPayment } from '../utils/orderStatusMeta'
import { useCartStore } from '../store/cartStore'

const formatRp = (n) => 'Rp ' + Number(n).toLocaleString('id-ID')
const formatDateTime = (date) => (
  date
    ? new Date(date).toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
    : '-'
)

const PAYMENT_COPY = {
  paid: {
    eyebrow: 'Pembayaran masuk',
    title: 'Pembayaran berhasil dikonfirmasi',
    description: 'Pesananmu sudah aman dan siap diproses oleh tim kami.',
  },
  pending: {
    eyebrow: 'Menunggu pembayaran',
    title: 'Tinggal selesaikan pembayarannya',
    description: 'Pesananmu sudah berhasil dibuat. Setelah pembayaran diselesaikan, pesanan langsung lanjut diproses.',
  },
  refunded: {
    eyebrow: 'Pembayaran dikembalikan',
    title: 'Dana pembayaran sudah dikembalikan',
    description: 'Pesanan ini tidak perlu dibayar lagi. Jika butuh bantuan lebih lanjut, hubungi admin toko.',
  },
  failed: {
    eyebrow: 'Pembayaran belum selesai',
    title: 'Pembayaran belum berhasil',
    description: 'Pesanan tetap tercatat. Kamu masih bisa membuka kembali halaman pembayaran dari sini tanpa membuat order baru.',
  },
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
  const location = useLocation()
  const navigate = useNavigate()
  const addItem = useCartStore((state) => state.addItem)
  const [paying, setPaying] = useState(false)
  const [refreshingStatus, setRefreshingStatus] = useState(false)
  const [restoringCart, setRestoringCart] = useState(false)
  const [activeMidtransOrderId, setActiveMidtransOrderId] = useState(null)
  const [successRedirectCountdown, setSuccessRedirectCountdown] = useState(8)
  const autoSyncTimerRef = useRef(null)
  const forceSyncOnReturnHandledRef = useRef(false)

  const { data: pesanan, isLoading, refetch, isFetching } = useQuery({
    queryKey: ['pesanan', kode],
    queryFn: () => getPesananDetail(kode),
  })

  const paymentState = useMemo(() => {
    if (pesanan?.status_bayar === 'paid') return 'paid'
    if (pesanan?.status_bayar === 'refunded') return 'refunded'
    if (isOutstandingPayment(pesanan?.status_bayar)) return 'pending'
    return 'failed'
  }, [pesanan?.status_bayar])

  const copy = PAYMENT_COPY[paymentState]
  const canContinueMidtrans =
    pesanan?.gateway_pembayaran === 'Midtrans'
    && (isOutstandingPayment(pesanan?.status_bayar) || pesanan?.status_bayar === 'failed')
  const paymentBadge = getPaymentStatusMeta(pesanan?.status_bayar)
  const orderBadge = getOrderStatusMeta(pesanan?.status_pesanan)
  const pendingHelp = resolvePendingHelp(pesanan?.channel_pembayaran)
  const needsPaymentAttention = paymentState === 'pending' || paymentState === 'failed'
  const canRestoreCart = paymentState === 'failed' && Array.isArray(pesanan?.detail) && pesanan.detail.length > 0
  const isLocalRuntime = typeof window !== 'undefined' && ['127.0.0.1', 'localhost'].includes(window.location.hostname)
  const paymentMode = useMemo(() => new URLSearchParams(location.search).get('payment'), [location.search])
  const queryMidtransOrderId = useMemo(() => new URLSearchParams(location.search).get('mid'), [location.search])
  const currentMidtransOrderId = activeMidtransOrderId || queryMidtransOrderId || pesanan?.kode_midtrans || null
  const returnedFromPayment = paymentMode === 'return'
  const arrivedAfterSuccessfulPayment = paymentMode === 'success'

  useEffect(() => {
    setActiveMidtransOrderId(queryMidtransOrderId || pesanan?.kode_midtrans || null)
  }, [kode, pesanan?.kode_midtrans, queryMidtransOrderId])

  useEffect(() => {
    forceSyncOnReturnHandledRef.current = false
  }, [kode, paymentMode, queryMidtransOrderId])

  const syncMidtransOrderStatus = async (midtransOrderId, force = false) => {
    if (!midtransOrderId) {
      return
    }

    await getMidtransPaymentStatus(midtransOrderId, force ? { force: true } : {})
  }

  useEffect(() => {
    if (!canContinueMidtrans || !currentMidtransOrderId) {
      return undefined
    }

    let cancelled = false
    let attempt = 0

    const backoffSteps = [10000, 15000, 30000, 45000, 60000]

    const clearScheduledSync = () => {
      if (autoSyncTimerRef.current) {
        window.clearTimeout(autoSyncTimerRef.current)
        autoSyncTimerRef.current = null
      }
    }

    const scheduleNextSync = () => {
      clearScheduledSync()

      const delay = backoffSteps[Math.min(attempt, backoffSteps.length - 1)]
      attempt += 1

      autoSyncTimerRef.current = window.setTimeout(() => {
        void syncPaymentStatus()
      }, delay)
    }

    const syncPaymentStatus = async (force = false) => {
      if (!force && document.visibilityState === 'hidden') {
        scheduleNextSync()
        return
      }

      try {
        await syncMidtransOrderStatus(currentMidtransOrderId, force)

        if (!cancelled) {
          await refetch()
        }
      } catch (error) {
        if (!cancelled) {
          console.error('[OrderSuccessPage][syncPaymentStatus]', error)
        }
      } finally {
        if (!cancelled) {
          scheduleNextSync()
        }
      }
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState !== 'visible' || cancelled) {
        return
      }

      attempt = 0
      clearScheduledSync()
      void syncPaymentStatus(true)
    }

    void syncPaymentStatus(returnedFromPayment)
    document.addEventListener('visibilitychange', handleVisibilityChange)

    return () => {
      cancelled = true
      clearScheduledSync()
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [canContinueMidtrans, currentMidtransOrderId, refetch, returnedFromPayment])

  useEffect(() => {
    if ((!returnedFromPayment && !arrivedAfterSuccessfulPayment) || forceSyncOnReturnHandledRef.current || !currentMidtransOrderId) {
      return
    }

    forceSyncOnReturnHandledRef.current = true

    void (async () => {
      try {
        await getMidtransPaymentStatus(currentMidtransOrderId, { force: true })
        await refetch()
      } catch (error) {
        console.error('[OrderSuccessPage][forceSyncOnReturn]', error)
      } finally {
        if (returnedFromPayment) {
          navigate(`/pesanan/${kode}`, { replace: true })
        }
      }
    })()
  }, [returnedFromPayment, arrivedAfterSuccessfulPayment, currentMidtransOrderId, refetch, navigate, kode])

  useEffect(() => {
    if (!arrivedAfterSuccessfulPayment || paymentState !== 'paid') {
      setSuccessRedirectCountdown(8)
      return undefined
    }

    setSuccessRedirectCountdown(8)

    const timer = window.setInterval(() => {
      setSuccessRedirectCountdown((current) => {
        if (current <= 1) {
          window.clearInterval(timer)
          navigate('/', { replace: true })
          return 0
        }

        return current - 1
      })
    }, 1000)

    return () => window.clearInterval(timer)
  }, [arrivedAfterSuccessfulPayment, paymentState, navigate])

  const handleContinuePayment = async () => {
    if (!pesanan?.kode_pesanan || paying) return

    setPaying(true)

    try {
      await openMidtransPayment({
        orderId: pesanan.kode_pesanan,
        callbacks: {
          onPrepared: async (payment) => {
            if (payment?.order_id) {
              setActiveMidtransOrderId(payment.order_id)
            }
            await refetch()
          },
          onSuccess: async (_result, payment) => {
            toast.success('Pembayaran berhasil dikonfirmasi')
            await syncMidtransOrderStatus(payment?.order_id || currentMidtransOrderId, true)
            await refetch()
          },
          onPending: async (_result, payment) => {
            toast.success('Pembayaranmu masih menunggu diselesaikan')
            await syncMidtransOrderStatus(payment?.order_id || currentMidtransOrderId, true)
            await refetch()
          },
          onError: async (_result, payment) => {
            toast.error('Pembayaran belum berhasil. Coba lagi.')
            await syncMidtransOrderStatus(payment?.order_id || currentMidtransOrderId, true)
            await refetch()
          },
          onClose: async (payment) => {
            await refetch()
            if (payment?.order_id) {
              setActiveMidtransOrderId(payment.order_id)
              await syncMidtransOrderStatus(payment.order_id)
              await refetch()
            }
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

  const handleRefreshStatus = async () => {
    if (refreshingStatus) return

    setRefreshingStatus(true)

    try {
      if (currentMidtransOrderId) {
        const statusResult = await getMidtransPaymentStatus(currentMidtransOrderId, { force: true })

        if (statusResult?.can_reopen_payment) {
          toast('Sesi pembayaran sebelumnya sudah tidak tersedia. Buka ulang halaman pembayaran untuk membuat sesi yang baru.')
        } else {
          toast.success('Status pembayaran berhasil diperbarui.')
        }
      }

      await refetch()
    } catch (error) {
      toast.error(error.response?.data?.message || error.message || 'Belum bisa mengecek status pembayaran')
    } finally {
      setRefreshingStatus(false)
    }
  }

  const handleRestoreToCart = async () => {
    if (!canRestoreCart || restoringCart) return

    setRestoringCart(true)

    try {
      const restoredItems = []
      const skippedItems = []

      for (const item of pesanan.detail || []) {
        const availableStock = Number(item.stok_tersedia || 0)

        if (availableStock <= 0) {
          skippedItems.push(item.nama_shade ? `${item.nama_produk} - ${item.nama_shade}` : item.nama_produk)
          continue
        }

        const quantity = Math.max(1, Math.min(Number(item.jumlah || 1), availableStock))

        addItem(
          {
            id_produk: item.id_produk,
            nama_produk: item.nama_produk,
            harga: Number(item.harga_sekarang || item.harga || 0),
            foto_utama: item.foto || item.produk?.foto_utama || null,
            slug: item.slug || item.produk?.slug || null,
            stok: availableStock,
          },
          item.id_shade
            ? {
                id_shade: item.id_shade,
                nama_shade: item.nama_shade,
                harga: Number(item.harga_sekarang || item.harga || 0),
                foto_utama: item.foto || item.produk?.foto_utama || null,
                stok: availableStock,
              }
            : null,
          quantity
        )

        restoredItems.push(item.nama_shade ? `${item.nama_produk} - ${item.nama_shade}` : item.nama_produk)
      }

      if (restoredItems.length === 0) {
        toast.error('Item pesanan ini sudah tidak punya stok untuk dikembalikan ke keranjang.')
        return
      }

      if (skippedItems.length > 0) {
        toast('Sebagian item berhasil dimasukkan lagi. Item yang stoknya habis dilewati.')
      } else {
        toast.success('Item dari pesanan ini berhasil dimasukkan lagi ke keranjang.')
      }

      navigate('/keranjang')
    } finally {
      setRestoringCart(false)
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
            <div className="flex flex-col items-center justify-center gap-3 text-center sm:flex-row sm:text-left">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-500 text-white shadow-card">
                {paymentState === 'paid' ? <CheckCircle2 size={22} /> : <Clock3 size={22} />}
              </div>
              <div>
                <p className="eyebrow">{copy.eyebrow}</p>
                <p className="font-display text-2xl font-bold text-ink-900">{copy.title}</p>
                <p className="mt-2 text-sm text-ink-600">{copy.description}</p>
              </div>
            </div>

            <div className="mt-8 rounded-card border border-brand-100 bg-brand-50/80 px-5 py-4 text-center">
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-ink-500">Nomor pesanan</p>
              <p className="mt-3 break-all font-display text-3xl font-bold text-brand-500">{kode}</p>
              <div className="mt-4 flex justify-center">
                <Button variant="secondary" size="sm" onClick={handleCopyOrderCode} iconLeft={<Copy size={14} />}>
                  Salin nomor pesanan
                </Button>
              </div>
            </div>

            {arrivedAfterSuccessfulPayment && paymentState === 'paid' && (
              <div className="mt-6 rounded-card border border-emerald-200 bg-emerald-50 px-5 py-5 text-center">
                <p className="text-xs font-semibold uppercase tracking-[0.22em] text-emerald-700">
                  Pembayaran berhasil
                </p>
                <h2 className="mt-2 font-display text-2xl font-bold text-ink-900">
                  Pesanan berhasil dikonfirmasi
                </h2>
                <p className="mt-3 text-sm leading-7 text-ink-600">
                  Detail pesanan sudah kami kirim ke emailmu. Silakan cek email untuk informasi pembelian yang lebih lengkap.
                  Terima kasih sudah berbelanja di Glossy Beauty.
                </p>
                <p className="mt-4 text-sm font-semibold text-emerald-700">
                  Kamu akan diarahkan ke beranda dalam {successRedirectCountdown} detik.
                </p>
              </div>
            )}

            {needsPaymentAttention && (
              <div className="mt-6 rounded-card border border-surface-200 bg-white px-5 py-4">
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 flex h-10 w-10 items-center justify-center rounded-full bg-brand-50 text-brand-500">
                    <Clock3 size={18} />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-ink-900">
                      {paymentState === 'failed' ? 'Pembayaran perlu dicoba lagi' : 'Langkah berikutnya'}
                    </p>
                    <p className="mt-2 text-sm leading-6 text-ink-600">
                      {paymentState === 'failed'
                        ? 'Pesanan sudah tersimpan. Kamu bisa membuka lagi halaman pembayaran untuk mencoba ulang, atau memasukkan itemnya kembali ke keranjang jika ingin checkout ulang.'
                        : pendingHelp}
                    </p>
                    {returnedFromPayment && (
                      <p className="mt-2 text-xs font-semibold text-brand-600">
                        Kami sedang memverifikasi status pembayaran terbarumu. Jika pembayaran sudah berhasil di Midtrans, status halaman ini akan diperbarui otomatis.
                      </p>
                    )}
                    <p className="mt-2 text-xs font-medium text-ink-500">
                      Status pembayaran dicek ulang otomatis dengan jeda bertahap selama halaman ini aktif.
                    </p>
                    {isLocalRuntime && (
                      <div className="mt-3 rounded-[1rem] border border-amber-200 bg-amber-50 px-3 py-3">
                        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-amber-800">
                          Testing lokal
                        </p>
                        <p className="mt-2 text-xs leading-6 text-amber-700">
                          Jika status di Midtrans sudah berhasil tetapi halaman ini masih pending, webhook otomatis biasanya belum bisa masuk ke backend localhost.
                          Gunakan tombol cek status, atau buka backend lewat URL publik seperti ngrok agar sinkronisasi pembayaran lebih akurat.
                        </p>
                      </div>
                    )}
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
                        <p className="line-clamp-2 text-sm font-bold text-ink-900">{item.nama_produk}</p>
                        {item.nama_shade && <p className="mt-1 text-xs font-semibold text-brand-500">{item.nama_shade}</p>}
                        <div className="mt-2 flex flex-wrap items-center justify-between gap-3 text-sm text-ink-600">
                          <span>x{item.jumlah}</span>
                          <span className="font-semibold text-ink-900">{formatRp(item.subtotal)}</span>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            {(pesanan?.no_resi || pesanan?.tracking_url || pesanan?.status_pesanan === 'shipped' || pesanan?.status_pesanan === 'delivered') && (
              <div className="mt-8 rounded-card border border-surface-200 bg-white px-5 py-4">
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 flex h-10 w-10 items-center justify-center rounded-full bg-brand-50 text-brand-500">
                    <Truck size={18} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-ink-900">Informasi pengiriman</p>
                    <div className="mt-3 space-y-2 text-sm text-ink-600">
                      <p className="break-words">Kurir: {`${pesanan?.kurir || '-'} ${pesanan?.layanan_kurir || ''}`.trim()}</p>
                      <p className="break-all">Nomor resi: {pesanan?.no_resi || 'Belum diinput admin'}</p>
                      <p>Dikirim: {formatDateTime(pesanan?.shipped_at)}</p>
                      <p>Diterima: {formatDateTime(pesanan?.delivered_at)}</p>
                    </div>
                    {pesanan?.tracking_url && (
                      <div className="mt-4">
                        <Button
                          as="a"
                          href={pesanan.tracking_url}
                          target="_blank"
                          rel="noreferrer"
                          variant="secondary"
                          size="sm"
                        >
                          Buka link tracking
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            <div className="mt-8 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {canContinueMidtrans && (
                <Button
                  size="lg"
                  className="min-h-12 w-full px-5 py-3 !h-auto whitespace-normal text-center leading-6"
                  onClick={handleContinuePayment}
                  disabled={paying || isFetching}
                  iconLeft={<CreditCard size={16} />}
                >
                  {paying ? 'Membuka pembayaran...' : 'Buka halaman pembayaran'}
                </Button>
              )}
              {canRestoreCart && (
                <Button
                  variant="secondary"
                  size="lg"
                  className="min-h-12 w-full px-5 py-3 !h-auto whitespace-normal text-center leading-6"
                  onClick={handleRestoreToCart}
                  disabled={restoringCart}
                  iconLeft={<ShoppingCart size={16} />}
                >
                  {restoringCart ? 'Memasukkan ke keranjang...' : 'Masukkan lagi ke keranjang'}
                </Button>
              )}
              <Button
                variant="secondary"
                size="lg"
                className="min-h-12 w-full px-5 py-3 !h-auto whitespace-normal text-center leading-6"
                onClick={handleRefreshStatus}
                disabled={isFetching || refreshingStatus}
                iconLeft={<RefreshCw size={16} />}
              >
                {isFetching || refreshingStatus ? 'Mengecek status...' : 'Cek status'}
              </Button>
              <Button
                as={Link}
                to="/pesanan"
                size="lg"
                className="min-h-12 w-full px-5 py-3 !h-auto whitespace-normal text-center leading-6"
                iconLeft={<Package size={16} />}
              >
                Lihat pesanan
              </Button>
              <Button
                as={Link}
                to="/"
                variant="secondary"
                size="lg"
                className="min-h-12 w-full px-5 py-3 !h-auto whitespace-normal text-center leading-6"
              >
                Lanjut belanja
              </Button>
            </div>
          </SurfaceCard>

          <div className="grid gap-6">
            <SurfaceCard variant="soft" className="p-6">
              <p className="eyebrow">Detail pembayaran</p>
              <h2 className="mt-2 font-display text-2xl font-bold text-ink-900">Pembayaranmu tercatat</h2>

              <div className="mt-5 space-y-3 rounded-card border border-brand-100 bg-white p-5">
                <SummaryRow
                  label={needsPaymentAttention ? 'Total tagihan' : 'Total dibayar customer'}
                  value={formatRp(pesanan?.total_harga || 0)}
                  accent
                />
                {needsPaymentAttention && (
                  <SummaryRow label="Status tindakan" value="Menunggu pembayaran diselesaikan" />
                )}
                <SummaryRow label="Subtotal produk" value={formatRp(pesanan?.subtotal || 0)} />
                <SummaryRow label="Diskon voucher" value={pesanan?.diskon ? `-${formatRp(pesanan.diskon)}` : formatRp(0)} />
                <SummaryRow label="Ongkir dibayar" value={formatRp(pesanan?.ongkir || 0)} />
                <SummaryRow label="Gateway pembayaran" value={pesanan?.gateway_pembayaran || '-'} />
                <SummaryRow label="Metode dipilih" value={pesanan?.channel_pembayaran || '-'} />
                <SummaryRow label="Kurir" value={`${pesanan?.kurir || '-'} ${pesanan?.layanan_kurir || ''}`.trim()} />
                <SummaryRow label="Nomor resi" value={pesanan?.no_resi || '-'} />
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
    <div className="flex flex-col gap-1 text-sm sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <span className="text-ink-600">{label}</span>
      <span className={accent ? 'break-words font-display text-2xl font-bold text-brand-500 sm:text-right' : 'break-words font-semibold text-ink-900 sm:text-right'}>
        {value}
      </span>
    </div>
  )
}

function SummaryBadgeRow({ label, badge }) {
  return (
    <div className="flex flex-col gap-2 text-sm sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <span className="text-ink-600">{label}</span>
      <Badge variant={badge.variant} className="self-start sm:self-auto">{badge.label}</Badge>
    </div>
  )
}
