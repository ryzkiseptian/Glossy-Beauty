import api from './axios'
 
export const createCheckout = (data) =>
  api.post('/checkout', data).then(r => r.data)
 
export const getSnapToken = (kode) =>
  api.get(`/checkout/${kode}/snap-token`).then(r => r.data)
 
export const getPesanan = () =>
  api.get('/pesanan').then(r => r.data)
 
export const getPesananDetail = (kode) =>
  api.get(`/pesanan/${kode}`).then(r => r.data)
 
export const applyVoucher = (kode, subtotal) =>
  api.post('/voucher/apply', { kode, subtotal }).then(r => r.data)
 
