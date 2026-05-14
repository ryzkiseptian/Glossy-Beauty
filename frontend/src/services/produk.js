import api from './axios'

const slugify = (value = '') =>
  value
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '')

const getProductItems = (payload) => {
  if (Array.isArray(payload)) return payload
  if (Array.isArray(payload?.data)) return payload.data
  return []
}

const getImageUrl = (rawImage, fullImageUrl = null) => (
  fullImageUrl ||
  (typeof rawImage === 'string' && /^https?:\/\//i.test(rawImage) ? rawImage : null)
)

const mapShade = (shade, product) => {
  if (!shade) return null

  const rawImage = shade.image || product.image || null
  const imageUrl = getImageUrl(rawImage, shade.image_url || product.image_url || null)
  const shadeName = shade.shade_name || shade.name || ''
  const stock = Number(shade.stock ?? 0)
  const effectivePrice = Number(shade.effective_price ?? shade.price ?? product.price ?? 0)

  return {
    id: shade.id,
    id_shade: shade.id,
    nama: shadeName,
    nama_shade: shadeName,
    slug: shade.slug || slugify(shadeName),
    harga: effectivePrice,
    stok: stock,
    kode_warna: shade.shade_code || null,
    sku: shade.sku || null,
    foto: rawImage,
    foto_utama: rawImage,
    foto_url: imageUrl,
    is_active: shade.is_active ?? true,
    _raw: shade,
  }
}

export function mapProduk(product) {
  if (!product) return null

  const rawImage = product.image || null
  const imageUrl = getImageUrl(rawImage, product.image_url || null)
  const shades = Array.isArray(product.variants)
    ? product.variants
        .map((shade) => mapShade(shade, product))
        .filter(Boolean)
    : []
  const shadePrices = shades
    .map((shade) => Number(shade.harga || 0))
    .filter((price) => price > 0)
  const lowestShadePrice = shadePrices.length > 0 ? Math.min(...shadePrices) : null
  const highestShadePrice = shadePrices.length > 0 ? Math.max(...shadePrices) : null
  const totalStock = Number(product.total_stock ?? (shades.length > 0 ? shades.reduce((sum, shade) => sum + Number(shade.stok || 0), 0) : 0))

  return {
    id: product.id,
    id_produk: product.id,
    nama: product.name,
    nama_produk: product.name,
    harga: Number(lowestShadePrice ?? product.price ?? 0),
    harga_mulai: Number(lowestShadePrice ?? product.price ?? 0),
    harga_tertinggi: Number(highestShadePrice ?? lowestShadePrice ?? product.price ?? 0),
    punya_variasi_harga: Boolean(lowestShadePrice !== null && highestShadePrice !== null && lowestShadePrice !== highestShadePrice),
    foto: product.image || null,
    foto_utama: rawImage,
    foto_url: imageUrl,
    stok: totalStock,
    slug: product.slug || slugify(product.name),
    deskripsi: product.description,
    kategori: product.category
      ? { nama_kategori: product.category?.name || 'Tanpa kategori', slug: product.category?.slug || slugify(product.category?.name || '') }
      : null,
    brand: product.brand
      ? { nama_brand: product.brand?.name || 'Tanpa brand' }
      : null,
    is_active: product.is_active ?? true,
    shades,
    jumlah_shade: shades.length,
    total_stock: totalStock,
    _raw: product,
  }
}

export async function getProdukUnggulan() {
  const res = await api.get('/products', {
    params: { per_page: 10, sort: 'newest' }
  })

  return getProductItems(res.data).map(mapProduk)
}

export async function getProdukBaru() {
  const res = await api.get('/products', {
    params: { sort: 'newest', per_page: 8 }
  })

  return getProductItems(res.data).map(mapProduk)
}

export async function getProduk(params = {}) {
  const sortMap = {
    terlaris: 'newest',
    terbaru: 'newest',
    termurah: 'price_asc',
    termahal: 'price_desc',
  }

  const res = await api.get('/products', {
    params: {
      search: params.search || params.q,
      sort: sortMap[params.sort] || params.sort || 'newest',
      category: params.kategori || params.category,
      brand: params.brand,
      harga_min: params.harga_min,
      harga_max: params.harga_max,
      per_page: params.per_page || 20,
      page: params.page || 1,
    }
  })

  const items = getProductItems(res.data)

  return {
    data: items.map(mapProduk),
    total: res.data?.total || items.length,
    current_page: res.data?.current_page || 1,
    last_page: res.data?.last_page || 1,
    per_page: res.data?.per_page || 20,
  }
}

export async function getProdukDetail(slugOrId) {
  const detailRes = await api.get(`/products/${slugOrId}`)
  const produk = mapProduk(detailRes.data)
  const relatedCategory = detailRes.data?.category?.slug

  let serupa = []

  if (relatedCategory) {
    const serupaRes = await api.get('/products', {
      params: { category: relatedCategory, per_page: 6 }
    })

    serupa = getProductItems(serupaRes.data)
      .filter(item => item.id !== detailRes.data.id)
      .slice(0, 6)
      .map(mapProduk)
  }

  return { produk, serupa }
}

export async function getProdukByKategori(kategori, params = {}) {
  return getProduk({ ...params, kategori })
}

export async function getBanner() {
  return []
}

export async function getKategori() {
  try {
    const res = await api.get('/categories')
    return (res.data?.data || []).map((item) => ({
      id_kategori: item.id,
      nama_kategori: item.name,
      slug: item.slug,
      jumlah_produk: item.products_count ?? 0,
    }))
  } catch (err) {
    console.error('[getKategori]', err)
    return []
  }
}
