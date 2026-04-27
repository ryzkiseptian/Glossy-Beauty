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
import { EmptyState } from '../components/ui/PageState'
import { resolveProductImage } from '../utils/productImageResolver'
import { openMidtransPayment } from '../utils/openMidtransPayment'

const formatRp = (n) => 'Rp ' + Number(n).toLocaleString('id-ID')
const formatKg = (grams) => `${(Number(grams || 0) / 1000).toFixed(2)} kg`

const PAYMENTS = [
  {
    value: 'midtrans',
    label: 'Pilih metode bayar di Midtrans',
    detail: 'Setelah lanjut, kamu bisa pilih QRIS, virtual account, kartu, atau e-wallet di halaman pembayaran.',
  },
]

const VOUCHER_OPTIONS = [
  {
    code: 'GLOSSY5',
    label: 'Diskon 5%',
    detail: 'Potongan 5% untuk subtotal minimum Rp 50.000.',
    minimumSubtotal: 50000,
  },
  {
    code: 'GLOSSY10',
    label: 'Diskon 10%',
    detail: 'Potongan 10% untuk subtotal minimum Rp 100.000.',
    minimumSubtotal: 100000,
  },
]

const STEP_META = [
  { id: 1, label: 'Alamat', icon: MapPinHouse },
  { id: 2, label: 'Pengiriman', icon: Truck },
  { id: 3, label: 'Pembayaran', icon: CreditCard },
]

const SHIPPING_SERVICE_PRIORITY = {
  INST: 1,
  SAME: 2,
  SDS: 2,
  YES: 3,
  BEST: 3,
  NEXT: 3,
  KILAT: 3,
  EZ: 4,
  REG: 4,
  OKE: 5,
  ECO: 5,
  CARGO: 6,
}

const SHIPPING_SERVICE_BADGES = {
  INST: { label: 'Instant', variant: 'primary' },
  SAME: { label: 'Same Day', variant: 'primary' },
  SDS: { label: 'Same Day', variant: 'primary' },
  YES: { label: 'Next Day', variant: 'success' },
  BEST: { label: 'Next Day', variant: 'success' },
  NEXT: { label: 'Next Day', variant: 'success' },
  KILAT: { label: 'Express', variant: 'success' },
  EZ: { label: 'Regular', variant: 'neutral' },
  REG: { label: 'Regular', variant: 'neutral' },
  OKE: { label: 'Hemat', variant: 'neutral' },
  ECO: { label: 'Hemat', variant: 'neutral' },
  CARGO: { label: 'Cargo', variant: 'danger' },
}

const getShippingPriority = (serviceCode) => SHIPPING_SERVICE_PRIORITY[serviceCode] ?? 99

const getShippingBadge = (serviceCode) => SHIPPING_SERVICE_BADGES[serviceCode] || {
  label: 'Layanan',
  variant: 'neutral',
}

const getUniqueShippingBadges = (services) => (
  [...new Map(
    services.map((service) => [getShippingBadge(service.service_code).label, getShippingBadge(service.service_code)])
  ).values()]
)

const toCheckoutProduct = (item) => ({
  nama_produk: item.nama_produk,
  foto_utama: item.foto,
})

const toCheckoutShade = (item) => (
  item.nama_shade
    ? { nama_shade: item.nama_shade, foto_utama: item.foto }
    : null
)

const buildCheckoutProfileDefaults = (user) => ({
  nama_penerima: user?.nama || user?.name || '',
  no_hp_penerima: user?.no_telepon || '',
  alamat_kirim: user?.alamat || '',
  kota: user?.kota || '',
  kode_pos: user?.kode_pos || '',
  kecamatan: user?.kecamatan || '',
  kelurahan: user?.kelurahan || '',
})

export default function CheckoutPage() {
  const items = useCartStore((state) => state.items)
  const getTotal = useCartStore((state) => state.getTotal)
  const clearCart = useCartStore((state) => state.clearCart)
  const user = useAuthStore((state) => state.user)
  const navigate = useNavigate()

  const [form, setForm] = useState(() => buildCheckoutProfileDefaults(user))
  const [kurir, setKurir] = useState('')
  const [layanan, setLayanan] = useState(null)
  const [metode, setMetode] = useState('midtrans')
  const [voucher, setVoucher] = useState('')
  const [voucherApplied, setVoucherApplied] = useState(null)
  const [voucherLoading, setVoucherLoading] = useState(false)
  const [loading, setLoading] = useState(false)
  const [step, setStep] = useState(1)
  const [shippingZone, setShippingZone] = useState(null)
  const [shippingLocality, setShippingLocality] = useState(null)
  const [shippingOptions, setShippingOptions] = useState([])
  const [shippingPackage, setShippingPackage] = useState(null)
  const [shippingLoading, setShippingLoading] = useState(false)

  const subtotal = getTotal()
  const hasItems = items.length > 0
  const ongkir = layanan?.price || 0
  const diskon = voucherApplied?.diskon || 0
  const total = subtotal + ongkir - diskon
  const selectedVoucherRule = VOUCHER_OPTIONS.find((option) => option.code === voucher) || null
  const voucherMinimumSubtotal = Number(
    voucherApplied?.minimum_subtotal
      ?? selectedVoucherRule?.minimumSubtotal
      ?? 0
  )
  const voucherMeetsMinimum = voucherMinimumSubtotal <= 0 || subtotal >= voucherMinimumSubtotal

  const isAddressStepComplete = () =>
    Boolean(
      form.nama_penerima.trim()
      && form.alamat_kirim.trim()
      && form.kota.trim()
      && form.kecamatan.trim()
      && form.kelurahan.trim()
    )

  const isShippingStepComplete = () =>
    Boolean(isAddressStepComplete() && kurir && layanan)

  const canAccessShippingStep = hasItems && isAddressStepComplete()
  const canAccessPaymentStep = hasItems && isShippingStepComplete()
  const supportsLocalExpress = shippingZone?.code === 'JABODETABEK'

  const ensureStepAccess = (targetStep) => {
    if (targetStep <= 1) {
      setStep(1)
      return true
    }

    if (!isAddressStepComplete()) {
      toast.error('Lengkapi alamat pengiriman dulu sebelum lanjut.')
      setStep(1)
      return false
    }

    if (targetStep === 2) {
      setStep(2)
      return true
    }

    if (!isShippingStepComplete()) {
      toast.error('Pilih pengiriman dulu sebelum masuk ke pembayaran.')
      setStep(2)
      return false
    }

    setStep(3)
    return true
  }

  const handleVoucher = async () => {
    if (!voucher || voucherLoading) return
    if (!voucherMeetsMinimum) {
      toast.error(`Voucher ini berlaku untuk subtotal mulai ${formatRp(voucherMinimumSubtotal)}.`)
      return
    }

    setVoucherLoading(true)
    try {
      const result = await applyVoucher(voucher, subtotal)
      setVoucherApplied(result)
      toast.success(`Voucher berhasil diterapkan. Potongan ${formatRp(result.diskon || 0)}.`)
    } catch (error) {
      toast.error(error.response?.data?.message || 'Voucher tidak valid')
    } finally {
      setVoucherLoading(false)
    }
  }

  useEffect(() => {
    if (!voucherApplied || !voucher) return

    if (subtotal < Number(voucherApplied.minimum_subtotal || 0)) {
      setVoucherApplied(null)
      toast.error('Voucher dilepas karena subtotal berada di bawah minimum belanja.')
    }
  }, [subtotal, voucherApplied, voucher])

  useEffect(() => {
    const defaults = buildCheckoutProfileDefaults(user)

    setForm((current) => ({
      nama_penerima: current.nama_penerima || defaults.nama_penerima,
      no_hp_penerima: current.no_hp_penerima || defaults.no_hp_penerima,
      alamat_kirim: current.alamat_kirim || defaults.alamat_kirim,
      kota: current.kota || defaults.kota,
      kode_pos: current.kode_pos || defaults.kode_pos,
      kecamatan: current.kecamatan || defaults.kecamatan,
      kelurahan: current.kelurahan || defaults.kelurahan,
    }))
  }, [user])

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
          district: form.kecamatan.trim(),
          subdistrict: form.kelurahan.trim(),
          postalCode: form.kode_pos.trim(),
          subtotal,
          items: items.map((item) => ({
            productId: item.id_produk,
            variantId: item.id_shade,
            quantity: item.jumlah,
          })),
        })

        if (cancelled) return

        setShippingZone(quote.zone)
        setShippingLocality(quote.locality)
        setShippingPackage(quote.package)
        setShippingOptions(quote.options)
        setKurir((current) => (
          current && quote.options.some((option) => option.courier_code === current) ? current : ''
        ))
        setLayanan((current) => (
          current ? quote.options.find((option) => option.id === current.id) || null : null
        ))
      } catch (error) {
        if (!cancelled) {
          setShippingOptions([])
          setShippingZone(null)
          setShippingLocality(null)
          setShippingPackage(null)
          toast.error(error.response?.data?.message || 'Opsi pengiriman belum tersedia.')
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
  }, [step, form.kota, form.kecamatan, form.kelurahan, form.kode_pos, subtotal, items])

  const groupedShippingOptions = shippingOptions
    .reduce((groups, option) => {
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
    .map((group) => ({
      ...group,
      services: [...group.services].sort((left, right) => {
        const priorityGap = getShippingPriority(left.service_code) - getShippingPriority(right.service_code)

        if (priorityGap !== 0) return priorityGap

        return Number(left.price) - Number(right.price)
      }),
    }))
    .sort((left, right) => {
      const leftPriority = Math.min(...left.services.map((service) => getShippingPriority(service.service_code)))
      const rightPriority = Math.min(...right.services.map((service) => getShippingPriority(service.service_code)))

      if (leftPriority !== rightPriority) return leftPriority - rightPriority

      return left.label.localeCompare(right.label, 'id-ID')
    })

  const goToShippingStep = () => {
    if (!canAccessShippingStep) {
      toast.error('Lengkapi alamat pengiriman dulu.')
      return
    }

    setStep(2)
  }

  const handleCheckout = async () => {
    if (!isAddressStepComplete()) {
      toast.error('Lengkapi alamat pengiriman terlebih dahulu.')
      return
    }
    if (!isShippingStepComplete()) {
      toast.error('Pilih kurir dan layanannya dulu.')
      return
    }
    if (!metode) {
      toast.error('Metode pembayaran belum siap.')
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
          id_shade: item.id_shade,
          jumlah: item.jumlah,
          nama_shade: item.nama_shade,
        })),
      })

      const isMidtrans = metode === 'midtrans'

      clearCart()

      if (!isMidtrans) {
        navigate(`/pesanan/${response.kode_pesanan}`)
        return
      }

      await openMidtransPayment({
        orderId: response.kode_pesanan,
        callbacks: {
          onSuccess: () => {
            toast.success('Pembayaran berhasil dikonfirmasi')
            navigate(`/pesanan/${response.kode_pesanan}`)
          },
          onPending: () => {
            toast.success('Pesanan berhasil dibuat. Lanjutkan pembayaran.')
            navigate(`/pesanan/${response.kode_pesanan}`)
          },
          onError: () => {
            toast.error('Pembayaran belum berhasil. Periksa kembali di detail pesanan.')
            navigate(`/pesanan/${response.kode_pesanan}`)
          },
          onClose: () => {
            toast('Pembayaran belum selesai. Lanjutkan dari detail pesanan.')
            navigate(`/pesanan/${response.kode_pesanan}`)
          },
        },
      })
    } catch (error) {
      toast.error(error.response?.data?.message || 'Checkout belum berhasil.')
    } finally {
      setLoading(false)
    }
  }

  const goToPaymentStep = () => {
    if (!canAccessPaymentStep) {
      toast.error('Pilih kurir dan layanan')
      return
    }

    setStep(3)
  }

  if (!hasItems) {
    return (
      <div className="min-h-screen bg-[linear-gradient(180deg,#fcf8f7_0%,#fffdfc_30%,#f3ecea_100%)]">
        <EmptyState
          title="Checkout belum bisa dimulai"
          description="Keranjang masih kosong. Tambahkan produk terlebih dahulu untuk melanjutkan checkout."
          actionLabel="Kembali ke Keranjang"
          actionTo="/keranjang"
        />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[linear-gradient(180deg,#fcf8f7_0%,#fffdfc_30%,#f3ecea_100%)] pb-16">
      <PageContainer className="pt-8">
        <section className="rounded-[2rem] border border-surface-200 bg-white p-6 shadow-card sm:p-8">
          <div className="mb-8">
            <p className="eyebrow mb-3">Checkout</p>
            <h1 className="heading-display">Lengkapi alamat, pengiriman, dan pembayaran</h1>
            <p className="body-muted mt-3 max-w-2xl">
              Setiap langkah disusun agar checkout lebih jelas dan mudah diikuti.
            </p>
          </div>

          <div className="mb-8 grid gap-3 md:grid-cols-3">
            {STEP_META.map((item) => {
              const Icon = item.icon
              const active = step === item.id
              const completed = step > item.id
              const locked = (item.id === 2 && !canAccessShippingStep) || (item.id === 3 && !canAccessPaymentStep)

              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={locked}
                  onClick={() => ensureStepAccess(item.id)}
                  className={`flex items-center gap-4 rounded-[1.5rem] border p-4 text-left transition disabled:cursor-not-allowed disabled:opacity-60 ${
                    active
                      ? 'border-brand-200 bg-brand-50 shadow-[0_16px_32px_rgba(180,84,108,0.12)]'
                      : locked
                        ? 'border-surface-200 bg-surface-50/70'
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
                    {locked && (
                      <p className="mt-1 text-xs text-ink-500">
                        {item.id === 2 ? 'Lengkapi alamat dulu' : 'Pilih pengiriman dulu'}
                      </p>
                    )}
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
                  description="Isi data pengiriman agar ongkir dan pilihan kurir ditampilkan dengan lebih akurat. Jika profil sudah terisi, data akan digunakan sebagai awal."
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
                        placeholder="Bekasi"
                      />
                    </Field>
                    <Field label="Kode Pos">
                      <Input
                        value={form.kode_pos}
                        onChange={(event) => setForm({ ...form, kode_pos: event.target.value })}
                        placeholder="12345"
                      />
                    </Field>
                    <Field label="Kecamatan">
                      <Input
                        value={form.kecamatan}
                        onChange={(event) => setForm({ ...form, kecamatan: event.target.value })}
                        placeholder="Bekasi Selatan"
                      />
                    </Field>
                    <Field label="Kelurahan">
                      <Input
                        value={form.kelurahan}
                        onChange={(event) => setForm({ ...form, kelurahan: event.target.value })}
                        placeholder="Kayuringin Jaya"
                      />
                    </Field>
                  </div>

                  <div className="mt-6 flex justify-end">
                    <Button onClick={goToShippingStep} size="lg" disabled={!canAccessShippingStep}>
                      Lanjut ke pengiriman
                    </Button>
                  </div>
                  {!canAccessShippingStep && (
                    <p className="mt-3 text-sm text-ink-500">
                      Lengkapi nama penerima, alamat, kota, kecamatan, dan kelurahan untuk melanjutkan ke pengiriman.
                    </p>
                  )}
                </SurfaceCard>
              )}

              {step === 2 && (
                <SurfaceCard
                  title="Pilih Pengiriman"
                  description="Bandingkan kurir dan layanan yang tersedia sebelum memilih pengiriman."
                >
                  <div className="mb-5 rounded-[1.25rem] border border-surface-200 bg-white px-4 py-3 text-sm text-ink-600">
                    <span className="font-semibold text-ink-900">Zona pengiriman:</span>{' '}
                    {shippingZone?.name || 'Menentukan zona...'}
                  </div>
                  {shippingLocality && (
                    <div className="mb-5 rounded-[1.25rem] border border-brand-100 bg-brand-50/70 px-4 py-3 text-sm text-ink-600">
                      <span className="font-semibold text-ink-900">Area terdeteksi:</span>{' '}
                      {shippingLocality.name}
                      {shippingLocality.pricing_note && (
                        <p className="mt-2 text-xs leading-6 text-ink-500">{shippingLocality.pricing_note}</p>
                      )}
                    </div>
                  )}
                  {shippingZone && (
                    <p className="mb-5 text-sm text-ink-500">
                      {supportsLocalExpress
                        ? 'Same day dan instant hanya tersedia untuk Bekasi, Jakarta, dan area Jabodetabek sekitarnya.'
                        : 'Untuk kota di luar Bekasi, Jakarta, dan Jabodetabek, yang tersedia hanya layanan reguler dan cargo.'}
                    </p>
                  )}
                  {shippingPackage && (
                    <div className="mb-5 rounded-[1.25rem] border border-surface-200 bg-surface-50/80 px-4 py-3 text-sm text-ink-600">
                      <p className="font-semibold text-ink-900">Ringkasan paket</p>
                      <p className="mt-2">
                        {shippingPackage.item_count} item, bobot tagihan {formatKg(shippingPackage.chargeable_weight_grams)}
                        {' '}({formatKg(shippingPackage.actual_weight_grams)} aktual)
                      </p>
                      <p className="mt-1 text-xs text-ink-500">
                        Dimensi estimasi {shippingPackage.dimensions_cm?.length} x {shippingPackage.dimensions_cm?.width} x {shippingPackage.dimensions_cm?.height} cm
                      </p>
                    </div>
                  )}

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
                        <div className="mb-3 flex flex-wrap gap-2">
                          {getUniqueShippingBadges(kurirItem.services).map((badge) => (
                            <Badge key={`${kurirItem.value}-${badge.label}`} variant={badge.variant}>
                              {badge.label}
                            </Badge>
                          ))}
                        </div>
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
                            <p className="text-sm text-ink-500">Pilih layanan yang sesuai untuk pesanan ini</p>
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
                                  <div className="flex flex-wrap items-center gap-2">
                                    <p className="text-sm font-bold text-ink-900">
                                      {service.service_name} ({service.etd_label})
                                    </p>
                                    <Badge variant={getShippingBadge(service.service_code).variant}>
                                      {getShippingBadge(service.service_code).label}
                                    </Badge>
                                  </div>
                                  <p className="mt-1 text-xs text-ink-500">{service.description}</p>
                                  {service.price_context && (
                                    <p className="mt-2 text-[11px] font-medium uppercase tracking-[0.18em] text-ink-400">
                                      Harga untuk area {service.price_context}
                                    </p>
                                  )}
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
                      Kembali ke alamat
                    </Button>
                    <Button size="lg" onClick={goToPaymentStep} disabled={!canAccessPaymentStep}>
                      Lanjut ke pembayaran
                    </Button>
                  </div>
                  {!canAccessPaymentStep && (
                    <p className="mt-3 text-sm text-ink-500">
                      Pilih kurir dan satu layanan pengiriman dulu sebelum masuk ke pembayaran.
                    </p>
                  )}
                </SurfaceCard>
              )}

              {step === 3 && (
                <SurfaceCard
                  title="Pilih Pembayaran & Voucher"
                  description="Setelah lanjut, kamu bisa pilih channel pembayaran yang tersedia di Midtrans."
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
                          <p className="mt-3 text-xs font-bold uppercase tracking-[0.24em] text-brand-500">
                            Diproses aman lewat Midtrans
                          </p>
                          <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold text-ink-500">
                            <span className="rounded-full bg-surface-100 px-3 py-1">QRIS</span>
                            <span className="rounded-full bg-surface-100 px-3 py-1">Virtual Account</span>
                            <span className="rounded-full bg-surface-100 px-3 py-1">Kartu</span>
                            <span className="rounded-full bg-surface-100 px-3 py-1">E-Wallet</span>
                          </div>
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
                      <p className="text-sm font-bold text-ink-900">Voucher / promo</p>
                    </div>

                    <div className="mb-4 grid gap-3 sm:grid-cols-2">
                      {VOUCHER_OPTIONS.map((option) => {
                        const active = voucher === option.code || voucherApplied?.code === option.code

                        return (
                          <button
                            key={option.code}
                            type="button"
                            onClick={() => {
                              if (voucherApplied) return
                              if (subtotal < option.minimumSubtotal) {
                                toast.error(`${option.code} berlaku untuk minimum belanja ${formatRp(option.minimumSubtotal)}.`)
                                return
                              }
                              setVoucher(option.code)
                            }}
                            className={`rounded-[1.25rem] border px-4 py-4 text-left transition ${
                              active
                                ? 'border-brand-200 bg-brand-50 shadow-[0_12px_24px_rgba(180,84,108,0.08)]'
                                : 'border-surface-200 bg-white hover:border-brand-200 hover:bg-surface-50/50'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-3">
                              <p className="text-sm font-bold text-ink-900">{option.label}</p>
                              <Badge variant={active ? 'primary' : 'neutral'}>{option.code}</Badge>
                            </div>
                            <p className="mt-2 text-sm leading-6 text-ink-600">{option.detail}</p>
                          </button>
                        )
                      })}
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
                        disabled={voucherLoading || Boolean(voucher && !voucherMeetsMinimum)}
                        onClick={voucherApplied ? () => {
                          setVoucherApplied(null)
                          setVoucher('')
                        } : handleVoucher}
                      >
                        {voucherApplied ? 'Hapus voucher' : voucherLoading ? 'Memeriksa...' : 'Pakai voucher'}
                      </Button>
                    </div>

                    <p className="mt-3 text-xs leading-6 text-ink-500">
                      Voucher hanya berlaku untuk subtotal produk. Ongkir tidak termasuk dalam potongan.
                    </p>

                    {voucher && !voucherMeetsMinimum && (
                      <p className="mt-2 text-xs font-semibold text-rose-600">
                        {voucher} belum bisa dipakai. Minimum belanja {formatRp(voucherMinimumSubtotal)}.
                      </p>
                    )}

                    {voucherApplied && (
                      <div className="mt-4 rounded-[1.25rem] border border-emerald-200 bg-emerald-50 px-4 py-3">
                        <p className="text-sm font-semibold text-emerald-700">
                          Voucher aktif: {voucherApplied.nama_voucher} - potongan {formatRp(voucherApplied.diskon)}
                        </p>
                        <p className="mt-1 text-xs text-emerald-700/80">
                          {voucherApplied.deskripsi || `Diskon ${voucherApplied.persentase}% diterapkan ke subtotal pesanan.`}
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="mt-6 flex flex-wrap justify-between gap-3">
                    <Button variant="secondary" size="lg" onClick={() => setStep(2)}>
                      Kembali ke pengiriman
                    </Button>
                    <Button size="lg" onClick={handleCheckout} disabled={loading}>
                      {loading ? 'Memproses...' : `Lanjut bayar ${formatRp(total)}`}
                    </Button>
                  </div>
                </SurfaceCard>
              )}
            </div>

            <aside className="rounded-[1.75rem] border border-surface-200 bg-surface-50 p-5 shadow-soft lg:sticky lg:top-24">
              <p className="eyebrow mb-3">Ringkasan</p>
              <h2 className="heading-section text-[1.7rem]">Ringkasan belanja</h2>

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
                <SummaryRow label="Ongkir" value={layanan ? (ongkir ? formatRp(ongkir) : 'Gratis') : 'Pilih layanan'} />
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
              {shippingPackage && (
                <p className="mt-4 text-center text-xs leading-6 text-ink-500">
                  Total ongkir dihitung dari lokasi tujuan, kurir, bobot tagihan {formatKg(shippingPackage.chargeable_weight_grams)}, dan dimensi paket.
                </p>
              )}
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
