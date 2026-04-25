import api from './axios'

// ── Helper: mapping field order backend → frontend ─────────────
function mapOrder(o) {
  if (!o) return null
  return {
    id_pesanan:     o.id,
    kode_pesanan:   o.order_number,
    status_pesanan: o.status,
    status_bayar:   o.payment_status,

    // Customer
    nama_customer:  o.customer_name,
    email_customer: o.customer_email,
    telp_customer:  o.customer_phone,
    alamat_kirim:   o.shipping_address,

    // Harga
    subtotal:       Number(o.subtotal || 0),
    ongkir:         Number(o.shipping_cost || 0),
    diskon:         Number(o.discount_amount || 0),
    total_harga:    Number(o.total || 0),

    // Lainnya
    metode_bayar:   o.payment_method,
    kurir:          o.shipping_method || '-',
    layanan_kurir:  o.shipping_service || '',
    kode_promo:     o.promo_code,
    catatan:        o.notes,

    // Items
    detail:         (o.items || []).map(mapOrderItem),

    // Tanggal
    CreatedDate:    o.created_at,
    UpdatedDate:    o.updated_at,

    _raw: o,
  }
}

function mapOrderItem(item) {
  return {
    id:           item.id,
    id_produk:    item.product_id,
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
    return []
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
    subtotal: payload.subtotal ?? 0,
  })

  return {
    zone: res.data?.zone || null,
    options: Array.isArray(res.data?.options) ? res.data.options : [],
  }
}

// ── POST /api/orders — buat order baru ────────────────────────
function normalizeCheckoutPayload(cartItemsOrPayload, maybeFormData) {
  if (Array.isArray(cartItemsOrPayload)) {
    const formData = maybeFormData || {}
    const shippingAddress = [
      formData.alamat,
      formData.kota,
      formData.kode_pos ? `Kode Pos ${formData.kode_pos}` : null,
    ].filter(Boolean).join(', ')

    return {
      customer_name: formData.nama,
      customer_email: formData.email,
      customer_phone: formData.telp || null,
      shipping_address: shippingAddress,
      payment_method: formData.metode_bayar,
      shipping_method: formData.kurir || null,
      shipping_service: formData.layanan_kurir || null,
      shipping_cost: formData.ongkir || 0,
      promo_code: formData.kode_promo || null,
      notes: formData.catatan || null,
      items: cartItemsOrPayload.map((item) => ({
        product_id: item.id || item.id_produk,
        quantity: item.qty || item.jumlah || 1,
        shade_name: item.nama_shade || null,
      })),
    }
  }

  const payload = cartItemsOrPayload || {}
  const shippingAddress = [
    payload.shipping_address || payload.alamat || payload.alamat_kirim,
    payload.kota || null,
    payload.kode_pos ? `Kode Pos ${payload.kode_pos}` : null,
  ].filter(Boolean).join(', ')

  return {
    customer_name: payload.customer_name || payload.nama || payload.nama_penerima,
    customer_email: payload.customer_email || payload.email || null,
    customer_phone: payload.customer_phone || payload.telp || payload.no_hp_penerima || null,
    shipping_address: shippingAddress,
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

// applyVoucher (sementara dummy)
export async function applyVoucher(code) {
  return {
    success: true,
    discount: 0,
    message: 'Voucher belum tersedia di backend',
  }
}
