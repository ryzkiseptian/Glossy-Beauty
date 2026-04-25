import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Check, CreditCard, MapPinHouse, Tag, Truck } from 'lucide-react'
import { useCartStore } from '../store/cartStore'
import { useAuthStore } from '../store/authStore'
import { applyVoucher, createCheckout, getShippingQuote } from '../services/checkout'
import toast from 'react-hot-toast'
import PageContainer from '../components/ui/PageContainer'
import Button from '../components/ui/Button'
import Input from '../components/ui/Input'
import Badge from '../components/ui/Badge'
import { resolveProductImage } from '../utils/productImageResolver'

const formatRp = (n) => 'Rp ' + Number(n).toLocaleString('id-ID')

const PAYMENTS = [
  { value: 'transfer', label: 'Transfer Bank', detail: 'Konfirmasi lebih familiar untuk pengguna baru.' },
  { value: 'midtrans', label: 'Midtrans (All Payment)', detail: 'Pilihan lengkap untuk kartu, VA, dan e-wallet.' },
  { value: 'gopay', label: 'GoPay', detail: 'Cepat dipakai di perangkat mobile.' },
  { value: 'ovo', label: 'OVO', detail: 'Alternatif dompet digital yang praktis.' },
  { value: 'cod', label: 'COD', detail: 'Bayar saat barang diterima, tergantung area layanan.' },
]

const STEP_META = [
  { id: 1, label: 'Alamat', icon: MapPinHouse },
  { id: 2, label: 'Pengiriman', icon: Truck },
  { id: 3, label: 'Pembayaran', icon: CreditCard },
]

const toCheckoutProduct = (item) => ({
  nama_produk: item.nama_produk,
  foto_utama: item.foto,
})

const toCheckoutShade = (item) => (
  item.nama_shade
    ? { nama_shade: item.nama_shade, foto_utama: item.foto }
    : null
)

export default function CheckoutPage() {
  const items = useCartStore((state) => state.items)
  const getTotal = useCartStore((state) => state.getTotal)
  const clearCart = useCartStore((state) => state.clearCart)
  const user = useAuthStore((state) => state.user)
  const navigate = useNavigate()

  const [form, setForm] = useState({
    nama_penerima: user?.nama || '',
    no_hp_penerima: user?.no_telepon || '',
    alamat_kirim: '',
    kota: '',
    kode_pos: '',
  })
  const [kurir, setKurir] = useState('')
  const [layanan, setLayanan] = useState(null)
  const [metode, setMetode] = useState('')
  const [voucher, setVoucher] = useState('')
  const [voucherApplied, setVoucherApplied] = useState(null)
  const [loading, setLoading] = useState(false)
  const [step, setStep] = useState(1)
  const [shippingZone, setShippingZone] = useState(null)
  const [shippingOptions, setShippingOptions] = useState([])
  const [shippingLoading, setShippingLoading] = useState(false)

  const subtotal = getTotal()
  const ongkir = layanan?.price || 0
  const diskon = voucherApplied?.diskon || 0
  const total = subtotal + ongkir - diskon

  const handleVoucher = async () => {
    if (!voucher) return
    try {
      const result = await applyVoucher(voucher, subtotal)
      setVoucherApplied(result)
      toast.success(`Voucher berhasil! Hemat ${formatRp(result.diskon)}`)
    } catch (error) {
      toast.error(error.response?.data?.message || 'Voucher tidak valid')
    }
  }

  useEffect(() => {
    if (step !== 2 || !form.kota.trim()) {
      return
    }

    let cancelled = false

    const loadShipping = async () => {
      setShippingLoading(true)

      try {
        const quote = await getShippingQuote({
          city: form.kota.trim(),
          subtotal,
        })

        if (cancelled) return

        setShippingZone(quote.zone)
        setShippingOptions(quote.options)
        setLayanan((current) => (
          current ? quote.options.find((option) => option.id === current.id) || null : null
        ))
      } catch (error) {
        if (!cancelled) {
          setShippingOptions([])
          setShippingZone(null)
          toast.error(error.response?.data?.message || 'Opsi pengiriman belum tersedia')
        }
      } finally {
        if (!cancelled) {
          setShippingLoading(false)
        }
      }
    }

    loadShipping()

    return () => {
      cancelled = true
    }
  }, [step, form.kota, subtotal])

  const groupedShippingOptions = shippingOptions.reduce((groups, option) => {
    const key = option.courier_code
    const currentGroup = groups.find((group) => group.value === key)

    if (currentGroup) {
      currentGroup.services.push(option)
      return groups
    }

    groups.push({
      value: key,
      label: option.courier_name,
      services: [option],
    })

    return groups
  }, [])

  const goToShippingStep = () => {
    if (!form.nama_penerima || !form.alamat_kirim || !form.kota) {
      toast.error('Lengkapi data pengiriman')
      return
    }

    setStep(2)
  }

  const handleCheckout = async () => {
    if (!form.nama_penerima || !form.alamat_kirim || !form.kota) {
      toast.error('Lengkapi data pengiriman')
      return
    }
    if (!kurir || !layanan) {
      toast.error('Pilih kurir dan layanan')
      return
    }
    if (!metode) {
      toast.error('Pilih metode pembayaran')
      return
    }

    setLoading(true)
    try {
      const response = await createCheckout({
        ...form,
        email: user?.email || '',
        kurir,
        layanan_kurir: layanan.service_code,
        shipping_rate_id: layanan.id,
        ongkir: layanan.price,
        metode_bayar: metode,
        voucher_kode: voucherApplied ? voucher : null,
        items: items.map((item) => ({
          id_produk: item.id_produk,
          jumlah: item.jumlah,
          nama_shade: item.nama_shade,
        })),
      })

      clearCart()
      navigate(`/pesanan/${response.kode_pesanan}`)
    } catch (error) {
      toast.error(error.response?.data?.message || 'Checkout gagal')
    } finally {
      setLoading(false)
    }
  }

  const goToPaymentStep = () => {
    if (!kurir || !layanan) {
      toast.error('Pilih kurir dan layanan')
      return
    }

    setStep(3)
  }

  return (
    <div className="min-h-screen bg-[linear-gradient(180deg,#fcf8f7_0%,#fffdfc_30%,#f3ecea_100%)] pb-16">
      <PageContainer className="pt-8">
        <section className="rounded-[2rem] border border-surface-200 bg-white p-6 shadow-card sm:p-8">
          <div className="mb-8">
            <p className="eyebrow mb-3">Checkout flow</p>
            <h1 className="heading-display">Checkout yang lebih fokus dan terstruktur</h1>
            <p className="body-muted mt-3 max-w-2xl">
              Setiap langkah dibuat seperti e-commerce modern: jelas, ringan, dan memandu user sampai pembayaran.
            </p>
          </div>

          <div className="mb-8 grid gap-3 md:grid-cols-3">
            {STEP_META.map((item) => {
              const Icon = item.icon
              const active = step === item.id
              const completed = step > item.id

              return (
                <button
                  key={item.id}
                  type="button"
                    onClick={() => setStep(item.id)}
                    className={`flex items-center gap-4 rounded-[1.5rem] border p-4 text-left transition ${
                      active
                      ? 'border-brand-200 bg-brand-50 shadow-[0_16px_32px_rgba(180,84,108,0.12)]'
                      : 'border-surface-200 bg-white hover:border-brand-200 hover:bg-surface-50/40'
                  }`}
                >
                  <div className={`flex h-12 w-12 items-center justify-center rounded-full ${
                    completed
                      ? 'bg-emerald-500 text-white'
                      : active
                        ? 'bg-brand-500 text-white'
                        : 'bg-surface-100 text-brand-400'
                  }`}>
                    {completed ? <Check size={18} /> : <Icon size={18} />}
                  </div>
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-[0.24em] text-ink-500">
                      Step {item.id}
                    </p>
                    <p className="mt-1 text-base font-bold text-ink-900">{item.label}</p>
                  </div>
                </button>
              )
            })}
          </div>

          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
            <div className="space-y-5">
              {step === 1 && (
                <SurfaceCard
                  title="Alamat Pengiriman"
                  description="Masukkan data pengiriman yang lengkap agar estimasi biaya dan kurir lebih akurat."
                >
                  <div className="grid gap-4 md:grid-cols-2">
                    <Field label="Nama Penerima">
                      <Input
                        value={form.nama_penerima}
                        onChange={(event) => setForm({ ...form, nama_penerima: event.target.value })}
                        placeholder="Nama lengkap penerima"
                      />
                    </Field>
                    <Field label="No. HP Penerima">
                      <Input
                        value={form.no_hp_penerima}
                        onChange={(event) => setForm({ ...form, no_hp_penerima: event.target.value })}
                        placeholder="08xxxxxxxxxx"
                      />
                    </Field>
                    <Field label="Alamat Lengkap" className="md:col-span-2">
                      <Input
                        as="textarea"
                        rows={4}
                        value={form.alamat_kirim}
                        onChange={(event) => setForm({ ...form, alamat_kirim: event.target.value })}
                        placeholder="Jl. nama jalan, RT/RW, kelurahan, kecamatan..."
                        className="min-h-[8rem] resize-y"
                      />
                    </Field>
                    <Field label="Kota">
                      <Input
                        value={form.kota}
                        onChange={(event) => setForm({ ...form, kota: event.target.value })}
                        placeholder="Jakarta Selatan"
                      />
                    </Field>
                    <Field label="Kode Pos">
                      <Input
                        value={form.kode_pos}
                        onChange={(event) => setForm({ ...form, kode_pos: event.target.value })}
                        placeholder="12345"
                      />
                    </Field>
                  </div>

                  <div className="mt-6 flex justify-end">
                    <Button onClick={goToShippingStep} size="lg">
                      Lanjut ke Pengiriman
                    </Button>
                  </div>
                </SurfaceCard>
              )}

              {step === 2 && (
                <SurfaceCard
                  title="Pilih Pengiriman"
                  description="Bandingkan kurir dan service level dengan layout yang lebih mudah dipindai."
                >
                  <div className="mb-5 rounded-[1.25rem] border border-surface-200 bg-white px-4 py-3 text-sm text-ink-600">
                    <span className="font-semibold text-ink-900">Zona pengiriman:</span>{' '}
                    {shippingZone?.name || 'Menentukan zona...'}
                  </div>

                  {shippingLoading ? (
                    <div className="grid gap-3">
                      {Array.from({ length: 3 }).map((_, index) => (
                        <div key={index} className="h-24 rounded-[1.5rem] border border-surface-200 bg-surface-50/60" />
                      ))}
                    </div>
                  ) : groupedShippingOptions.length === 0 ? (
                    <div className="rounded-[1.5rem] border border-dashed border-brand-200 bg-white px-5 py-6 text-sm text-ink-600">
                      Opsi pengiriman belum tersedia untuk kota ini. Ubah kota tujuan atau coba lagi.
                    </div>
                  ) : (
                  <div className="space-y-4">
                    {groupedShippingOptions.map((kurirItem) => (
                      <div key={kurirItem.value} className="rounded-[1.5rem] border border-surface-200 bg-white p-4">
                        <button
                          type="button"
                          onClick={() => {
                            setKurir(kurirItem.value)
                            setLayanan(null)
                          }}
                          className={`flex w-full items-center justify-between rounded-[1.25rem] border px-4 py-4 text-left transition ${
                            kurir === kurirItem.value
                              ? 'border-brand-200 bg-brand-50 text-brand-600'
                              : 'border-surface-200 bg-surface-50 text-ink-900'
                          }`}
                        >
                          <div>
                            <p className="text-base font-bold">{kurirItem.label}</p>
                            <p className="text-sm text-ink-500">Pilih layanan terbaik untuk pesananmu</p>
                          </div>
                          {kurir === kurirItem.value && <Check size={18} />}
                        </button>

                        {kurir === kurirItem.value && (
                          <div className="mt-3 grid gap-3">
                            {kurirItem.services.map((service) => (
                              <button
                                key={service.id}
                                type="button"
                                onClick={() => setLayanan(service)}
                                className={`flex items-center justify-between rounded-[1.25rem] border px-4 py-4 text-left transition ${
                                  layanan?.id === service.id
                                    ? 'border-brand-200 bg-brand-50'
                                    : 'border-surface-200 bg-white hover:border-brand-200 hover:bg-surface-50/50'
                                }`}
                              >
                                <div>
                                  <p className="text-sm font-bold text-ink-900">
                                    {service.service_name} ({service.etd_label})
                                  </p>
                                  <p className="mt-1 text-xs text-ink-500">{service.description}</p>
                                </div>
                                <p className="font-display text-2xl font-bold text-brand-600">
                                  {service.price === 0 ? 'Gratis' : formatRp(service.price)}
                                </p>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                  )}

                  <div className="mt-6 flex flex-wrap justify-between gap-3">
                    <Button variant="secondary" size="lg" onClick={() => setStep(1)}>
                      Kembali ke Alamat
                    </Button>
                    <Button size="lg" onClick={goToPaymentStep}>
                      Lanjut ke Pembayaran
                    </Button>
                  </div>
                </SurfaceCard>
              )}

              {step === 3 && (
                <SurfaceCard
                  title="Pembayaran & Voucher"
                  description="Pilih metode bayar dengan informasi singkat agar user cepat mengambil keputusan."
                >
                  <div className="space-y-3">
                    {PAYMENTS.map((payment) => (
                      <button
                        key={payment.value}
                        type="button"
                        onClick={() => setMetode(payment.value)}
                        className={`flex w-full items-center justify-between rounded-[1.25rem] border px-4 py-4 text-left transition ${
                          metode === payment.value
                            ? 'border-brand-200 bg-brand-50 shadow-[0_14px_28px_rgba(180,84,108,0.1)]'
                            : 'border-surface-200 bg-white hover:border-brand-200 hover:bg-surface-50/50'
                        }`}
                      >
                        <div>
                          <p className="text-base font-bold text-ink-900">{payment.label}</p>
                          <p className="mt-1 text-sm text-ink-500">{payment.detail}</p>
                        </div>
                        {metode === payment.value && (
                          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-500 text-white">
                            <Check size={18} />
                          </div>
                        )}
                      </button>
                    ))}
                  </div>

                  <div className="mt-6 rounded-[1.5rem] border border-surface-200 bg-[linear-gradient(180deg,rgba(255,255,255,0.98),rgba(252,248,247,0.92))] p-5">
                    <div className="mb-3 flex items-center gap-2">
                      <Tag size={16} className="text-brand-600" />
                      <p className="text-sm font-bold text-ink-900">Voucher / Promo</p>
                    </div>

                    <div className="flex flex-col gap-3 sm:flex-row">
                      <Input
                        value={voucher}
                        onChange={(event) => setVoucher(event.target.value.toUpperCase())}
                        placeholder="Masukkan kode voucher"
                        disabled={Boolean(voucherApplied)}
                        className={voucherApplied ? 'border-emerald-200 bg-emerald-50' : ''}
                      />
                      <Button
                        variant={voucherApplied ? 'secondary' : 'primary'}
                        onClick={voucherApplied ? () => {
                          setVoucherApplied(null)
                          setVoucher('')
                        } : handleVoucher}
                      >
                        {voucherApplied ? 'Hapus Voucher' : 'Pakai Voucher'}
                      </Button>
                    </div>

                    {voucherApplied && (
                      <p className="mt-3 text-sm font-semibold text-emerald-600">
                        Voucher aktif: {voucherApplied.nama_voucher} — hemat {formatRp(voucherApplied.diskon)}
                      </p>
                    )}
                  </div>

                  <div className="mt-6 flex flex-wrap justify-between gap-3">
                    <Button variant="secondary" size="lg" onClick={() => setStep(2)}>
                      Kembali ke Pengiriman
                    </Button>
                    <Button size="lg" onClick={handleCheckout} disabled={loading}>
                      {loading ? 'Memproses...' : `Bayar ${formatRp(total)}`}
                    </Button>
                  </div>
                </SurfaceCard>
              )}
            </div>

            <aside className="rounded-[1.75rem] border border-surface-200 bg-surface-50 p-5 shadow-soft lg:sticky lg:top-24">
              <p className="eyebrow mb-3">Order review</p>
              <h2 className="heading-section text-[1.7rem]">Ringkasan Belanja</h2>

              <div className="mt-5 space-y-3">
                {items.map((item) => {
                  const imageSrc = resolveProductImage(toCheckoutProduct(item), toCheckoutShade(item))

                  return (
                    <div
                      key={`${item.id_produk}-${item.id_shade}`}
                      className="grid grid-cols-[3.5rem_minmax(0,1fr)] gap-3 rounded-[1.25rem] border border-surface-200 bg-white p-3"
                    >
                      <div className="overflow-hidden rounded-[1rem] bg-surface-100 p-2">
                        <div className="aspect-square">
                          <img src={imageSrc} alt={item.nama_produk} className="h-full w-full object-contain" />
                        </div>
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-ink-900">{item.nama_produk}</p>
                        {item.nama_shade && (
                          <p className="mt-1 text-xs font-semibold text-brand-600">{item.nama_shade}</p>
                        )}
                        <div className="mt-2 flex items-center justify-between gap-3 text-xs text-ink-500">
                          <span>x{item.jumlah}</span>
                          <span className="font-semibold text-ink-900">{formatRp(item.harga * item.jumlah)}</span>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>

              <div className="mt-5 space-y-3 rounded-[1.5rem] border border-surface-200 bg-white p-5">
                <SummaryRow label="Subtotal" value={formatRp(subtotal)} />
                <SummaryRow label="Ongkir" value={ongkir ? formatRp(ongkir) : '-'} />
                <SummaryRow
                  label="Diskon"
                  value={diskon ? `-${formatRp(diskon)}` : '-'}
                  valueClassName={diskon ? 'text-emerald-600' : ''}
                />
              </div>

              <div className="mt-4 rounded-[1.5rem] bg-[linear-gradient(135deg,rgba(248,242,243,0.95),rgba(255,255,255,0.98))] p-5">
                <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-ink-500">Total pembayaran</p>
                <p className="price-display mt-2">{formatRp(total)}</p>
              </div>

              <Badge variant="neutral" className="mt-4 w-full justify-center py-2 text-sm">
                Langkah {step} dari 3
              </Badge>
            </aside>
          </div>
        </section>
      </PageContainer>
    </div>
  )
}

function SurfaceCard({ title, description, children }) {
  return (
    <section className="rounded-[1.75rem] border border-surface-200 bg-[linear-gradient(180deg,rgba(255,255,255,0.98),rgba(252,248,247,0.92))] p-5 shadow-soft sm:p-6">
      <div className="mb-6">
        <h2 className="heading-section">{title}</h2>
        <p className="body-muted mt-3">{description}</p>
      </div>
      {children}
    </section>
  )
}

function Field({ label, children, className = '' }) {
  return (
    <div className={className}>
      <label className="mb-2 block text-sm font-semibold text-ink-900">{label}</label>
      {children}
    </div>
  )
}

function SummaryRow({ label, value, valueClassName = '' }) {
  return (
    <div className="flex items-center justify-between gap-3 text-sm">
      <span className="text-ink-600">{label}</span>
      <span className={`font-semibold text-ink-900 ${valueClassName}`.trim()}>{value}</span>
    </div>
  )
}
