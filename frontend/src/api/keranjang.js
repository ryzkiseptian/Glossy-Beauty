import api from './axios'
 
export const getKeranjang = () =>
  api.get('/keranjang').then(r => r.data)
 
export const addKeranjang = (data) =>
  api.post('/keranjang', data).then(r => r.data)
 
export const updateKeranjang = (id, jumlah) =>
  api.put(`/keranjang/${id}`, { jumlah }).then(r => r.data)
 
export const deleteKeranjang = (id) =>
  api.delete(`/keranjang/${id}`).then(r => r.data)
 