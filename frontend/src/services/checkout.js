import api from './axios'

function normalizePaymentType(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : ''
}

function formatBankName(value) {
  if (typeof value !== 'string' || value.trim() === '') return ''

  return value
    .trim()
    .split(/[\s_-]+/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(' ')
}

function resolveMidtransChannel(payment) {
  const payload = payment?.payload || {}
  const paymentType = normalizePaymentType(payment?.payment_method) || normalizePaymentType(payload.payment_type)

  switch (paymentType) {
    case 'qris':
      return 'QRIS'
    case 'gopay':
      return 'GoPay'
    case 'shopeepay':
      return 'ShopeePay'
    case 'credit_card':
      return 'Kartu Kredit / Debit'
    case 'echannel':
      return 'Mandiri Bill Payment'
    case 'akulaku':
      return 'Akulaku'
    case 'cstore': {
      const storeName = formatBankName(payload.store)
      return storeName || 'Convenience Store'
    }
    case 'bank_transfer': {
      const bank =
        payload.va_numbers?.[0]?.bank ||
        payload.bank ||
        (payload.permata_va_number ? 'permata' : '')

      const bankLabel = formatBankName(bank)
      return bankLabel ? `${bankLabel} Virtual Account` : 'Virtual Account'
    }
    default:
      return ''
  }
}

function resolvePaymentLabels(order) {
  const latestPayment = order?.latestPayment || null
  const isMidtransGateway = order?.payment_method === 'midtrans' || latestPayment?.provider === 'midtrans'
  const gateway = isMidtransGateway ? 'Midtrans' : (order?.payment_method || '-')
  const channel = isMidtransGateway
    ? resolveMidtransChannel(latestPayment) || (order?.payment_status === 'paid' ? 'Midtrans' : 'Pilih di halaman pembayaran')
    : (order?.payment_method || '-')

  return { gateway, channel }
}

// ── Helper: mapping field order backend → frontend ─────────────
function mapOrder(o) {
  if (!o) return null
  const paymentLabels = resolvePaymentLabels(o)

  return {
    id_pesanan:     o.id,
    kode_pesanan:   o.order_number,
    kode_midtrans:  o.midtrans_order_id || null,
    status_pesanan: o.status,
    status_bayar:   o.payment_status,

    // Customer
    nama_customer:  o.customer_name,
    email_customer: o.customer_email,
    telp_customer:  o.customer_phone,
    alamat_kirim:   o.shipping_address,
    kota_kirim:     o.shipping_city || '',
    kecamatan_kirim: o.shipping_district || '',
    kelurahan_kirim: o.shipping_subdistrict || '',
    kode_pos_kirim: o.shipping_postal_code || '',

    // Harga
    subtotal:       Number(o.subtotal || 0),
    ongkir:         Number(o.shipping_cost || 0),
    diskon:         Number(o.discount_amount || 0),
    total_harga:    Number(o.total || 0),

    // Lainnya
    metode_bayar:   o.payment_method,
    gateway_pembayaran: paymentLabels.gateway,
    channel_pembayaran: paymentLabels.channel,
    kurir:          o.shipping_method || '-',
    layanan_kurir:  o.shipping_service || '',
    kode_promo:     o.promo_code,
    catatan:        o.notes,

    // Items
    detail:         (o.items || []).map(mapOrderItem),

    // Tanggal
    CreatedDate:    o.created_at,
    UpdatedDate:    o.updated_at,
    pembayaran_terakhir: o.latestPayment || null,

    _raw: o,
  }
}

function mapOrderItem(item) {
  return {
    id:           item.id,
    id_produk:    item.product_id,
    id_shade:     item.product_variant_id || null,
    nama_produk:  item.product_name,
    nama_shade:   item.shade_name || null,
    harga:        Number(item.price),
    jumlah:       item.quantity,
    subtotal:     Number(item.subtotal),
    produk:       item.product ? {
      nama_produk: item.product.name,
      foto_utama:  item.product.image,
      foto_url:    item.product.image_url,
    } : null,
  }
}

// ── GET /api/orders — daftar semua order ──────────────────────
export async function getPesanan(params = {}) {
  try {
    const res = await api.get('/orders', { params: { per_page: 20, ...params } })
    const list = res.data?.data || res.data || []
    return Array.isArray(list) ? list.map(mapOrder) : []
  } catch (err) {
    console.error('[getPesanan]', err)
    throw err
  }
}

// ── GET /api/orders/{id} — detail order ───────────────────────
export async function getDetailPesanan(kodeOrId) {
  try {
    const res = await api.get(`/orders/${kodeOrId}`)
    return mapOrder(res.data?.data || res.data)
  } catch (err) {
    console.error('[getDetailPesanan]', err)
    throw err
  }
}

export async function getShippingQuote(payload) {
  const res = await api.post('/shipping/quote', {
    city: payload.city,
    district: payload.district,
    subdistrict: payload.subdistrict,
    postal_code: payload.postalCode ?? null,
    subtotal: payload.subtotal ?? 0,
    items: (payload.items || []).map((item) => ({
      product_id: item.productId ?? item.product_id ?? item.id_produk,
      variant_id: item.variantId ?? item.variant_id ?? item.id_shade ?? null,
      quantity: item.quantity ?? item.qty ?? item.jumlah ?? 1,
    })),
  })

  return {
    zone: res.data?.zone || null,
    locality: res.data?.locality || null,
    package: res.data?.package || null,
    options: Array.isArray(res.data?.options) ? res.data.options : [],
  }
}

// ── POST /api/orders — buat order baru ────────────────────────
function normalizeCheckoutPayload(cartItemsOrPayload, maybeFormData) {
  if (Array.isArray(cartItemsOrPayload)) {
    const formData = maybeFormData || {}
    const shippingAddress = [
      formData.alamat,
      formData.kelurahan || null,
      formData.kecamatan || null,
      formData.kota,
      formData.kode_pos ? `Kode Pos ${formData.kode_pos}` : null,
    ].filter(Boolean).join(', ')

    return {
      customer_name: formData.nama,
      customer_email: formData.email,
      customer_phone: formData.telp || null,
      shipping_address: shippingAddress,
      shipping_city: formData.kota || null,
      shipping_district: formData.kecamatan || null,
      shipping_subdistrict: formData.kelurahan || null,
      shipping_postal_code: formData.kode_pos || null,
      payment_method: formData.metode_bayar,
      shipping_method: formData.kurir || null,
      shipping_service: formData.layanan_kurir || null,
      shipping_cost: formData.ongkir || 0,
      promo_code: formData.kode_promo || null,
      notes: formData.catatan || null,
      items: cartItemsOrPayload.map((item) => ({
        product_id: item.id || item.id_produk,
        quantity: item.qty || item.jumlah || 1,
        variant_id: item.variant_id || item.id_shade || null,
        shade_name: item.nama_shade || null,
      })),
    }
  }

  const payload = cartItemsOrPayload || {}
  const shippingAddress = [
    payload.shipping_address || payload.alamat || payload.alamat_kirim,
    payload.kelurahan || null,
    payload.kecamatan || null,
    payload.kota || null,
    payload.kode_pos ? `Kode Pos ${payload.kode_pos}` : null,
  ].filter(Boolean).join(', ')

  return {
    customer_name: payload.customer_name || payload.nama || payload.nama_penerima,
    customer_email: payload.customer_email || payload.email || null,
    customer_phone: payload.customer_phone || payload.telp || payload.no_hp_penerima || null,
    shipping_address: shippingAddress,
    shipping_city: payload.shipping_city || payload.kota || null,
    shipping_district: payload.shipping_district || payload.kecamatan || null,
    shipping_subdistrict: payload.shipping_subdistrict || payload.kelurahan || null,
    shipping_postal_code: payload.shipping_postal_code || payload.kode_pos || null,
    payment_method: payload.payment_method || payload.metode_bayar || null,
    shipping_method: payload.shipping_method || payload.kurir || null,
    shipping_service: payload.shipping_service || payload.layanan_kurir || null,
    shipping_rate_id: payload.shipping_rate_id || payload.id_ongkir || null,
    shipping_cost: payload.shipping_cost ?? payload.ongkir ?? 0,
    promo_code: payload.promo_code || payload.kode_promo || payload.voucher_kode || null,
    notes: payload.notes || payload.catatan || null,
    items: (payload.items || []).map((item) => ({
      product_id: item.product_id || item.id || item.id_produk,
      quantity: item.quantity || item.qty || item.jumlah || 1,
      variant_id: item.variant_id || item.id_shade || null,
      shade_name: item.shade_name || item.nama_shade || null,
    })),
  }
}

export async function buatPesanan(cartItemsOrPayload, formData) {
  const payload = normalizeCheckoutPayload(cartItemsOrPayload, formData)

  const res = await api.post('/orders', payload)
  const order = mapOrder(res.data?.data || res.data)

  return {
    ...order,
    order,
    message: res.data?.message || 'Order berhasil dibuat.',
  }
}

export async function createMidtransPayment(orderId) {
  const res = await api.post('/payment/create', { order_id: orderId })
  return res.data?.data || {}
}

export async function getMidtransPaymentStatus(orderId) {
  const res = await api.get(`/payment/status/${encodeURIComponent(orderId)}`)
  return res.data?.data || {}
}

// ── PATCH /api/orders/{id}/status ─────────────────────────────
export async function updateStatusPesanan(id, status, paymentStatus) {
  const payload = {}
  if (status)        payload.status = status
  if (paymentStatus) payload.payment_status = paymentStatus

  const res = await api.patch(`/orders/${id}/status`, payload)
  return mapOrder(res.data?.data || res.data)
}

// ── ALIAS (FIX ERROR IMPORT DI FRONTEND) ──────────────────────

// createCheckout → buatPesanan
export const createCheckout = buatPesanan

// getPesananDetail → getDetailPesanan
export const getPesananDetail = getDetailPesanan

export async function applyVoucher(code, subtotal) {
  const res = await api.post('/orders/apply-voucher', {
    promo_code: code,
    subtotal,
  })

  return res.data?.data || {}
}
