import { getMappedProductImage, getMappedShadeImage } from '../data/productImageMap'

export const FALLBACK_PRODUCT_IMAGE = '/images/fallback-product.svg'

const toApiOrigin = (apiUrl = '') => apiUrl.replace(/\/+$/, '').replace(/\/api$/i, '')

const normalizePath = (value = '') => {
  if (typeof value !== 'string') return ''
  return value.trim().replace(/\\/g, '/')
}

const encodePath = (value = '') => encodeURI(value).replace(/#/g, '%23')

const dedupe = (items) => [...new Set(items.filter(Boolean))]

const isAbsoluteUrl = (value = '') => /^https?:\/\//i.test(value)

const isLocalImagePath = (value = '') => /^\/?images\//i.test(value)

const isStoragePath = (value = '') => /^\/?storage\//i.test(value)

const buildLocalImagePath = (value) => {
  const normalized = normalizePath(value)

  if (!normalized) return null

  if (isLocalImagePath(normalized)) {
    return encodePath(normalized.startsWith('/') ? normalized : `/${normalized}`)
  }

  return encodePath(`/images/${normalized.replace(/^\/+/, '').replace(/^images\//i, '')}`)
}

const buildStorageImagePath = (value) => {
  const normalized = normalizePath(value)

  if (!normalized) return null

  const cleaned = normalized.replace(/^\/+/, '').replace(/^storage\//i, '')
  const storagePath = `/storage/${cleaned}`
  const apiOrigin = toApiOrigin(import.meta.env.VITE_API_URL || '')

  return encodePath(apiOrigin ? `${apiOrigin}${storagePath}` : storagePath)
}

const resolveExplicitImage = (source) => {
  const normalized = normalizePath(source || '')

  if (!normalized) return null
  if (isAbsoluteUrl(normalized)) return encodePath(normalized)
  if (isLocalImagePath(normalized)) {
    return encodePath(normalized.startsWith('/') ? normalized : `/${normalized}`)
  }
  if (isStoragePath(normalized)) return buildStorageImagePath(normalized)

  return /\.[a-z0-9]+$/i.test(normalized) ? buildStorageImagePath(normalized) : null
}

export const resolveProductImageCandidates = (product, selectedShade = null) => dedupe([
  buildLocalImagePath(getMappedShadeImage(product?.nama_produk, selectedShade?.nama_shade)),
  buildLocalImagePath(getMappedProductImage(product?.nama_produk)),
  resolveExplicitImage(selectedShade?.foto_url),
  resolveExplicitImage(product?.foto_url),
  resolveExplicitImage(selectedShade?.foto_utama),
  resolveExplicitImage(product?.foto_utama),
  FALLBACK_PRODUCT_IMAGE,
])

export const resolveProductImage = (product, selectedShade = null) =>
  resolveProductImageCandidates(product, selectedShade)[0] || FALLBACK_PRODUCT_IMAGE
