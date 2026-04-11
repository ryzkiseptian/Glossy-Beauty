export const formatRupiah = (angka) => {
  if (!angka && angka !== 0) return 'Rp 0'
  return 'Rp ' + Number(angka).toLocaleString('id-ID')
}
 
export const formatDiskon = (harga, hargaCoret) => {
  if (!hargaCoret || hargaCoret <= harga) return 0
  return Math.round(((hargaCoret - harga) / hargaCoret) * 100)
}
 
export const formatRating = (rating) => {
  return Number(rating).toFixed(1)
}
 
export const formatTanggal = (dateStr) => {
  if (!dateStr) return '-'
  return new Date(dateStr).toLocaleDateString('id-ID', {
    day:   '2-digit',
    month: 'long',
    year:  'numeric',
  })
}