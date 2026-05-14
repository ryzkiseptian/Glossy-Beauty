const ORDER_STATUS_META = {
  pending: { variant: 'danger', label: 'Menunggu pembayaran' },
  paid: { variant: 'success', label: 'Siap diproses' },
  processing: { variant: 'neutral', label: 'Sedang diproses' },
  shipped: { variant: 'primary', label: 'Dalam pengiriman' },
  delivered: { variant: 'success', label: 'Sudah diterima' },
  cancelled: { variant: 'danger', label: 'Dibatalkan' },
  cancel: { variant: 'danger', label: 'Dibatalkan' },
  failed: { variant: 'danger', label: 'Pembayaran gagal' },
}

const PAYMENT_STATUS_META = {
  unpaid: { variant: 'danger', label: 'Belum dibayar' },
  pending: { variant: 'primary', label: 'Menunggu pembayaran' },
  paid: { variant: 'success', label: 'Sudah dibayar' },
  failed: { variant: 'danger', label: 'Pembayaran gagal' },
  refunded: { variant: 'neutral', label: 'Dana dikembalikan' },
}

export const ORDER_STATUS_OPTIONS = [
  { value: 'pending', label: ORDER_STATUS_META.pending.label },
  { value: 'paid', label: ORDER_STATUS_META.paid.label },
  { value: 'processing', label: ORDER_STATUS_META.processing.label },
  { value: 'shipped', label: ORDER_STATUS_META.shipped.label },
  { value: 'delivered', label: ORDER_STATUS_META.delivered.label },
  { value: 'cancelled', label: ORDER_STATUS_META.cancelled.label },
  { value: 'failed', label: ORDER_STATUS_META.failed.label },
]

export const PAYMENT_STATUS_OPTIONS = [
  { value: 'unpaid', label: PAYMENT_STATUS_META.unpaid.label },
  { value: 'pending', label: PAYMENT_STATUS_META.pending.label },
  { value: 'paid', label: PAYMENT_STATUS_META.paid.label },
  { value: 'failed', label: PAYMENT_STATUS_META.failed.label },
  { value: 'refunded', label: PAYMENT_STATUS_META.refunded.label },
]

const OUTSTANDING_PAYMENT_STATUSES = new Set(['unpaid', 'pending'])
const SUCCESSFUL_PAYMENT_STATUSES = new Set(['paid'])
const RUNNING_ORDER_STATUSES = new Set(['pending', 'paid', 'processing', 'shipped'])

export function getOrderStatusMeta(status) {
  return ORDER_STATUS_META[status] || ORDER_STATUS_META.pending
}

export function getPaymentStatusMeta(status) {
  return PAYMENT_STATUS_META[status] || PAYMENT_STATUS_META.unpaid
}

export function isOutstandingPayment(status) {
  return OUTSTANDING_PAYMENT_STATUSES.has(status)
}

export function isSuccessfulPayment(status) {
  return SUCCESSFUL_PAYMENT_STATUSES.has(status)
}

export function isRunningOrder(status) {
  return RUNNING_ORDER_STATUSES.has(status)
}
