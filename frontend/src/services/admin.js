import api from './axios'

export const getAdminDashboard = async () => {
  const res = await api.get('/admin/dashboard')
  return res.data
}

const mapAdminUser = (user) => ({
  id: user.id,
  name: user.name || '',
  email: user.email || '',
  role: user.role || 'user',
  created_at: user.created_at || null,
  _raw: user,
})

export const getAdminUsers = async (params = {}) => {
  const res = await api.get('/admin/users', { params })
  const payload = res.data || {}
  const items = Array.isArray(payload?.data) ? payload.data : []

  return {
    data: items.map(mapAdminUser),
    total: payload.total || items.length,
    current_page: payload.current_page || 1,
    last_page: payload.last_page || 1,
    per_page: payload.per_page || params.per_page || 10,
  }
}

const normalizeAdminUserPayload = (payload = {}, { requirePassword = false } = {}) => {
  const normalized = {
    name: payload.name?.trim() || '',
    email: payload.email?.trim() || '',
    role: payload.role === 'admin' ? 'admin' : 'user',
  }

  const password = payload.password?.trim() || ''

  if (requirePassword || password) {
    normalized.password = password
  }

  return normalized
}

export const createAdminUser = async (payload) => {
  const res = await api.post('/admin/users', normalizeAdminUserPayload(payload, { requirePassword: true }))
  return mapAdminUser(res.data?.data)
}

export const updateAdminUser = async (id, payload) => {
  const res = await api.put(`/admin/users/${id}`, normalizeAdminUserPayload(payload))
  return mapAdminUser(res.data?.data)
}

export const deleteAdminUser = async (id) => {
  const res = await api.delete(`/admin/users/${id}`)
  return res.data
}

const mapAdminProduct = (product) => {
  const activeVariants = Array.isArray(product.variants) ? product.variants : []
  const activeVariantsCount = Number(product.active_variants_count ?? activeVariants.length)
  const allVariantsCount = Number(product.all_variants_count ?? activeVariantsCount)

  return {
    id: product.id,
    name: product.name,
    slug: product.slug,
    description: product.description || '',
    price: Number(product.price ?? 0),
    stock: Number(product.total_stock ?? product.stock ?? 0),
    legacy_stock: Number(product.stock ?? 0),
    image: product.image || '',
    image_url: product.image_url || null,
    is_active: Boolean(product.is_active),
    category_id: product.category_id ?? product.category?.id ?? '',
    brand_id: product.brand_id ?? product.brand?.id ?? '',
    category_name: product.category?.name || '-',
    brand_name: product.brand?.name || '-',
    variants_count: allVariantsCount,
    active_variants_count: activeVariantsCount,
    has_variants: allVariantsCount > 0,
    has_active_variants: activeVariantsCount > 0,
    total_stock: Number(product.total_stock ?? product.stock ?? 0),
    weight_grams: Number(product.weight_grams ?? 0),
    length_cm: product.length_cm === null || product.length_cm === undefined ? null : Number(product.length_cm),
    width_cm: product.width_cm === null || product.width_cm === undefined ? null : Number(product.width_cm),
    height_cm: product.height_cm === null || product.height_cm === undefined ? null : Number(product.height_cm),
    variants: activeVariants.map(mapAdminVariant),
    _raw: product,
  }
}

const mapAdminVariant = (variant) => ({
  id: variant.id,
  product_id: variant.product_id,
  shade_name: variant.shade_name || variant.name || '',
  shade_code: variant.shade_code || '',
  stock: Number(variant.stock ?? 0),
  price: variant.price === null || variant.price === undefined ? null : Number(variant.price),
  effective_price: Number(variant.effective_price ?? variant.price ?? 0),
  weight_grams: Number(variant.weight_grams ?? 0),
  length_cm: variant.length_cm === null || variant.length_cm === undefined ? null : Number(variant.length_cm),
  width_cm: variant.width_cm === null || variant.width_cm === undefined ? null : Number(variant.width_cm),
  height_cm: variant.height_cm === null || variant.height_cm === undefined ? null : Number(variant.height_cm),
  sku: variant.sku || '',
  is_active: Boolean(variant.is_active ?? true),
  _raw: variant,
})

const normalizeProductPayload = (payload = {}) => ({
  name: payload.name?.trim() || '',
  slug: payload.slug?.trim() || null,
  description: payload.description?.trim() || null,
  price:
    payload.price === '' || payload.price === null || payload.price === undefined
      ? null
      : Number(payload.price),
  ...(payload.stock !== undefined ? { stock: Number(payload.stock || 0) } : {}),
  weight_grams:
    payload.weight_grams === '' || payload.weight_grams === null || payload.weight_grams === undefined
      ? null
      : Number(payload.weight_grams),
  length_cm:
    payload.length_cm === '' || payload.length_cm === null || payload.length_cm === undefined
      ? null
      : Number(payload.length_cm),
  width_cm:
    payload.width_cm === '' || payload.width_cm === null || payload.width_cm === undefined
      ? null
      : Number(payload.width_cm),
  height_cm:
    payload.height_cm === '' || payload.height_cm === null || payload.height_cm === undefined
      ? null
      : Number(payload.height_cm),
  image: payload.image?.trim() || null,
  is_active: Boolean(payload.is_active),
  category_id: Number(payload.category_id),
  brand_id: Number(payload.brand_id),
})

export const getAdminProducts = async (params = {}) => {
  const res = await api.get('/admin/products', { params })
  const payload = res.data || {}
  const items = Array.isArray(payload?.data) ? payload.data : []

  return {
    data: items.map(mapAdminProduct),
    total: payload.total || items.length,
    current_page: payload.current_page || 1,
    last_page: payload.last_page || 1,
    per_page: payload.per_page || params.per_page || 12,
  }
}

export const getAdminProductOptions = async () => {
  const res = await api.get('/admin/products/options')
  return {
    categories: Array.isArray(res.data?.categories) ? res.data.categories : [],
    brands: Array.isArray(res.data?.brands) ? res.data.brands : [],
    pricing: res.data?.pricing || {
      fallback_base: 99000,
      category_base: {},
      brand_adjustment: {},
    },
  }
}

export const getAdminProductVariants = async (productId) => {
  const res = await api.get(`/admin/products/${productId}/variants`)
  const items = Array.isArray(res.data?.data) ? res.data.data : []

  return {
    data: items.map(mapAdminVariant),
    total_stock: Number(res.data?.total_stock ?? 0),
  }
}

export const createAdminProductVariant = async (productId, payload) => {
  const res = await api.post(`/admin/products/${productId}/variants`, {
    shade_name: payload.shade_name?.trim() || '',
    shade_code: payload.shade_code?.trim() || null,
    stock: Number(payload.stock || 0),
    price:
      payload.price === '' || payload.price === null || payload.price === undefined
        ? null
        : Number(payload.price),
    weight_grams:
      payload.weight_grams === '' || payload.weight_grams === null || payload.weight_grams === undefined
        ? null
        : Number(payload.weight_grams),
    length_cm:
      payload.length_cm === '' || payload.length_cm === null || payload.length_cm === undefined
        ? null
        : Number(payload.length_cm),
    width_cm:
      payload.width_cm === '' || payload.width_cm === null || payload.width_cm === undefined
        ? null
        : Number(payload.width_cm),
    height_cm:
      payload.height_cm === '' || payload.height_cm === null || payload.height_cm === undefined
        ? null
        : Number(payload.height_cm),
    sku: payload.sku?.trim() || null,
    is_active: payload.is_active ?? true,
  })

  return {
    data: mapAdminVariant(res.data?.data),
    total_stock: Number(res.data?.total_stock ?? 0),
  }
}

export const updateAdminProductVariant = async (variantId, payload) => {
  const res = await api.put(`/admin/variants/${variantId}`, {
    shade_name: payload.shade_name?.trim() || '',
    shade_code: payload.shade_code?.trim() || null,
    stock: Number(payload.stock || 0),
    price:
      payload.price === '' || payload.price === null || payload.price === undefined
        ? null
        : Number(payload.price),
    weight_grams:
      payload.weight_grams === '' || payload.weight_grams === null || payload.weight_grams === undefined
        ? null
        : Number(payload.weight_grams),
    length_cm:
      payload.length_cm === '' || payload.length_cm === null || payload.length_cm === undefined
        ? null
        : Number(payload.length_cm),
    width_cm:
      payload.width_cm === '' || payload.width_cm === null || payload.width_cm === undefined
        ? null
        : Number(payload.width_cm),
    height_cm:
      payload.height_cm === '' || payload.height_cm === null || payload.height_cm === undefined
        ? null
        : Number(payload.height_cm),
    sku: payload.sku?.trim() || null,
    is_active: payload.is_active ?? true,
  })

  return {
    data: mapAdminVariant(res.data?.data),
    total_stock: Number(res.data?.total_stock ?? 0),
  }
}

export const deleteAdminProductVariant = async (variantId) => {
  const res = await api.delete(`/admin/variants/${variantId}`)
  return {
    ...res.data,
    total_stock: Number(res.data?.total_stock ?? 0),
  }
}

export const createAdminProduct = async (payload) => {
  const res = await api.post('/admin/products', normalizeProductPayload(payload))
  return mapAdminProduct(res.data)
}

export const updateAdminProduct = async (id, payload) => {
  const res = await api.put(`/admin/products/${id}`, normalizeProductPayload(payload))
  return mapAdminProduct(res.data)
}

export const deleteAdminProduct = async (id) => {
  const res = await api.delete(`/admin/products/${id}`)
  return res.data
}
