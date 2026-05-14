import { Link, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ChevronRight, Package, ReceiptText, ShoppingBag, Truck } from 'lucide-react'
import toast from 'react-hot-toast'
import { getPesanan } from '../services/checkout'
import { logout as apiLogout } from '../services/auth'
import { useAuthStore } from '../store/authStore'
import AccountShell from '../components/account/AccountShell'
import Button from '../components/ui/Button'
import Badge from '../components/ui/Badge'
import {
  getOrderStatusMeta,
  getPaymentStatusMeta,
  isOutstandingPayment,
  isRunningOrder,
  isSuccessfulPayment,
} from '../utils/orderStatusMeta'

const formatRp = (value) => `Rp ${Number(value || 0).toLocaleString('id-ID')}`
const formatTanggal = (date) => (
  date
    ? new Date(date).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })
    : '-'
)

export default function OrdersPage() {
  const user = useAuthStore((state) => state.user)
  const clearAuth = useAuthStore((state) => state.logout)
  const navigate = useNavigate()

  const { data: pesananList = [], isLoading, isError, refetch } = useQuery({
    queryKey: ['pesanan-list'],
    queryFn: getPesanan,
    retry: 1,
  })

  const handleLogout = async () => {
    try {
      await apiLogout()
    } catch (error) {
      console.error('[OrdersPage][logout]', error)
    }

    clearAuth()
    navigate('/')
    toast.success('Berhasil keluar')
  }

  return (
    <AccountShell
      user={user}
      title="Riwayat pesanan"
      description="Semua pesananmu ada di sini agar lebih mudah dipantau."
      actions={(
        <div className="flex flex-wrap gap-3">
          <Button as={Link} to="/katalog" variant="secondary" size="lg" iconLeft={<ShoppingBag size={16} />}>
            Belanja lagi
          </Button>
          <Button size="lg" onClick={() => refetch()}>
            Muat ulang pesanan
          </Button>
        </div>
      )}
      onLogout={handleLogout}
    >
      {isLoading ? (
        <div className="grid gap-4">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="skeleton h-40 rounded-[1.75rem] border border-surface-200 bg-white" />
          ))}
        </div>
      ) : isError ? (
        <StateCard
          icon={<ReceiptText size={24} />}
          title="Pesanan belum bisa dimuat"
          description="Muat ulang halaman atau coba lagi beberapa saat lagi."
          action={<Button onClick={() => refetch()}>Coba Lagi</Button>}
        />
      ) : pesananList.length === 0 ? (
        <StateCard
          icon={<Package size={24} />}
          title="Belum ada pesanan"
          description="Begitu checkout pertamamu berhasil, daftar pesanan bakal muncul di sini."
          action={(
            <Button as={Link} to="/katalog" iconRight={<ChevronRight size={16} />}>
              Mulai belanja
            </Button>
          )}
        />
      ) : (
        <div className="space-y-4">
          <section className="rounded-[1.75rem] border border-surface-200 bg-white p-5 shadow-soft sm:p-6">
            <div className="flex flex-col gap-4 border-b border-surface-200 pb-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="eyebrow">Ringkasan pesanan</p>
                <h2 className="heading-section mt-3">Pesanan saya</h2>
              </div>
              <Badge variant="neutral" className="justify-center self-start px-4 py-2 text-sm sm:self-auto">
                {pesananList.length} pesanan tercatat
              </Badge>
            </div>

            <div className="mt-6 grid gap-4 md:grid-cols-3">
              <MetricCard label="Total pesanan" value={`${pesananList.length}`} caption="Semua order tercatat" />
              <MetricCard
                label="Masih berjalan"
                value={`${pesananList.filter((item) => isRunningOrder(item.status_pesanan)).length}`}
                caption="Pesanan yang masih diproses"
              />
              <MetricCard
                label="Sudah dibayar"
                value={`${pesananList.filter((item) => isSuccessfulPayment(item.status_bayar)).length}`}
                caption="Pembayaran berhasil"
              />
            </div>
          </section>

          <div className="space-y-4">
            {pesananList.map((pesanan) => {
              const statusBadge = getOrderStatusMeta(pesanan.status_pesanan)
              const paymentBadge = getPaymentStatusMeta(pesanan.status_bayar)
              const itemCount = pesanan.detail?.length || 0
              const needsPayment = isOutstandingPayment(pesanan.status_bayar)

              return (
                <Link
                  key={pesanan.id_pesanan}
                  to={`/pesanan/${pesanan.kode_pesanan}`}
                  className="group block rounded-[1.75rem] border border-surface-200 bg-white p-5 shadow-soft transition hover:-translate-y-1 hover:shadow-card sm:p-6"
                >
                  <div className="flex flex-col gap-4 border-b border-surface-200 pb-5 lg:flex-row lg:items-start lg:justify-between">
                    <div>
                      <p className="eyebrow">Kode pesanan</p>
                      <h3 className="mt-3 break-all font-display text-2xl font-bold text-ink-900">
                        {pesanan.kode_pesanan}
                      </h3>
                      <p className="mt-2 text-sm text-ink-600">
                        Dibuat pada {formatTanggal(pesanan.CreatedDate)}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={paymentBadge.variant}>{paymentBadge.label}</Badge>
                      <Badge variant={statusBadge.variant}>{statusBadge.label}</Badge>
                    </div>
                  </div>

                  <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_14rem]">
                    <div>
                      <div className="flex flex-wrap items-center gap-3 text-sm text-ink-600">
                        <span className="inline-flex items-center gap-2">
                          <Package size={15} className="text-brand-400" />
                          {itemCount} item
                        </span>
                        {pesanan.metode_bayar && (
                          <span className="inline-flex items-center gap-2">
                            <ReceiptText size={15} className="text-brand-400" />
                            {pesanan.channel_pembayaran || pesanan.gateway_pembayaran || 'Pembayaran'}
                          </span>
                        )}
                        <span className="inline-flex max-w-full items-center gap-2 break-all">
                          <Truck size={15} className="text-brand-400" />
                          {pesanan.no_resi ? `Resi ${pesanan.no_resi}` : 'Status terpantau'}
                        </span>
                      </div>

                      {pesanan.detail?.length > 0 && (
                        <div className="mt-4 rounded-[1.5rem] bg-[linear-gradient(180deg,#ffffff_0%,#fcf8f7_100%)] p-4">
                          <p className="text-sm font-bold text-ink-900">Ringkasan item</p>
                          <div className="mt-3 flex flex-wrap gap-2">
                            {pesanan.detail.slice(0, 3).map((item, index) => (
                              <Badge key={`${item.nama_produk}-${index}`} variant="neutral" className="max-w-full truncate">
                                {item.nama_produk} x{item.jumlah}
                              </Badge>
                            ))}
                            {pesanan.detail.length > 3 && (
                              <Badge variant="primary">+{pesanan.detail.length - 3} item lainnya</Badge>
                            )}
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="rounded-[1.5rem] border border-surface-200 bg-white p-4 text-left sm:p-5 lg:text-right">
                      <p className="text-[11px] font-bold uppercase tracking-[0.24em] text-ink-500">
                        {needsPayment ? 'Total tagihan' : 'Total dibayar'}
                      </p>
                      <p className="price-display mt-3 break-words">
                        {formatRp(pesanan.total_harga)}
                      </p>
                      <div className="mt-3 space-y-1 text-xs text-ink-500">
                        <p>Subtotal {formatRp(pesanan.subtotal)}</p>
                        <p>Ongkir {formatRp(pesanan.ongkir)}</p>
                        <p>Diskon {pesanan.diskon ? `-${formatRp(pesanan.diskon)}` : formatRp(0)}</p>
                      </div>
                      {needsPayment && (
                        <p className="mt-3 text-xs font-semibold leading-5 text-brand-600">
                          Pesanan sudah dibuat. Selesaikan pembayaran dari detail pesanan.
                        </p>
                      )}
                      <div className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-brand-600 transition group-hover:translate-x-1">
                        {needsPayment ? 'Lanjutkan pembayaran' : 'Lihat detail'}
                        <ChevronRight size={16} />
                      </div>
                    </div>
                  </div>
                </Link>
              )
            })}
          </div>
        </div>
      )}
    </AccountShell>
  )
}

function MetricCard({ label, value, caption }) {
  return (
    <div className="rounded-[1.5rem] bg-[linear-gradient(180deg,#ffffff_0%,#fcf8f7_100%)] p-5">
      <p className="text-[11px] font-bold uppercase tracking-[0.24em] text-ink-500">{label}</p>
      <p className="mt-3 break-words font-display text-3xl font-bold text-ink-900 sm:text-4xl">{value}</p>
      <p className="mt-2 text-sm leading-6 text-ink-600">{caption}</p>
    </div>
  )
}

function StateCard({ icon, title, description, action }) {
  return (
    <div className="rounded-[1.75rem] border border-surface-200 bg-white p-8 text-center shadow-soft">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-surface-100 text-brand-600">
        {icon}
      </div>
      <h2 className="heading-section mt-5">{title}</h2>
      <p className="body-muted mx-auto mt-3 max-w-md">{description}</p>
      <div className="mt-6 flex justify-center">{action}</div>
    </div>
  )
}
