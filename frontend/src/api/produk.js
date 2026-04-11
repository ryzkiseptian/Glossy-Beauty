import api from './axios'
 
export const getProduk = (params) =>
  api.get('/produk', { params }).then(r => r.data)
 
export const getProdukDetail = (slug) =>
  api.get(`/produk/${slug}`).then(r => r.data)
 
export const getFlashSale = () =>
  api.get('/flash-sale').then(r => r.data)
 
export const getProdukBaru = () =>
  api.get('/produk-baru').then(r => r.data)
 
export const getKategori = () =>
  api.get('/kategori').then(r => r.data)
 
export const getBrand = () =>
  api.get('/brand').then(r => r.data)
 
export const getBanner = () =>
  api.get('/banner').then(r => r.data)