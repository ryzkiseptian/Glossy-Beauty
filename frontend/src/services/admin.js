import api from './axios'
import { mapOrder } from './checkout'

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
  updated_at: user.updated_at || null,
  created_by_name: user.created_by_name || user.creator?.name || '',
  updated_by_name: user.updated_by_name || user.updater?.name || '',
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

const mapAdminCategory = (category) => ({
  id: category.id,
  name: category.name || '',
  slug: category.slug || '',
  description: category.description || '',
  products_count: Number(category.products_count ?? 0),
  created_at: category.created_at || null,
  updated_at: category.updated_at || null,
  created_by_name: category.created_by_name || category.creator?.name || '',
  updated_by_name: category.updated_by_name || category.updater?.name || '',
  _raw: category,
})

const normalizeAdminCategoryPayload = (payload = {}) => ({
  name: payload.name?.trim() || '',
  slug: payload.slug?.trim() || null,
  description: payload.description?.trim() || null,
})

export const getAdminCategories = async (params = {}) => {
  const res = await api.get('/admin/categories', { params })
  const payload = res.data || {}
  const items = Array.isArray(payload?.data) ? payload.data : []

  return {
    data: items.map(mapAdminCategory),
    total: payload.total || items.length,
    current_page: payload.current_page || 1,
    last_page: payload.last_page || 1,
    per_page: payload.per_page || params.per_page || 10,
  }
}

export const createAdminCategory = async (payload) => {
  const res = await api.post('/admin/categories', normalizeAdminCategoryPayload(payload))
  return mapAdminCategory(res.data?.data)
}

export const updateAdminCategory = async (id, payload) => {
  const res = await api.put(`/admin/categories/${id}`, normalizeAdminCategoryPayload(payload))
  return mapAdminCategory(res.data?.data)
}

export const deleteAdminCategory = async (id) => {
  const res = await api.delete(`/admin/categories/${id}`)
  return res.data
}

const mapAdminBrand = (brand) => ({
  id: brand.id,
  name: brand.name || '',
  slug: brand.slug || '',
  description: brand.description || '',
  logo: brand.logo || '',
  products_count: Number(brand.products_count ?? 0),
  created_at: brand.created_at || null,
  updated_at: brand.updated_at || null,
  created_by_name: brand.created_by_name || brand.creator?.name || '',
  updated_by_name: brand.updated_by_name || brand.updater?.name || '',
  _raw: brand,
})

const normalizeAdminBrandPayload = (payload = {}) => ({
  name: payload.name?.trim() || '',
  slug: payload.slug?.trim() || null,
  description: payload.description?.trim() || null,
  logo: payload.logo?.trim() || null,
})

export const getAdminBrands = async (params = {}) => {
  const res = await api.get('/admin/brands', { params })
  const payload = res.data || {}
  const items = Array.isArray(payload?.data) ? payload.data : []

  return {
    data: items.map(mapAdminBrand),
    total: payload.total || items.length,
    current_page: payload.current_page || 1,
    last_page: payload.last_page || 1,
    per_page: payload.per_page || params.per_page || 10,
  }
}

export const createAdminBrand = async (payload) => {
  const res = await api.post('/admin/brands', normalizeAdminBrandPayload(payload))
  return mapAdminBrand(res.data?.data)
}

export const updateAdminBrand = async (id, payload) => {
  const res = await api.put(`/admin/brands/${id}`, normalizeAdminBrandPayload(payload))
  return mapAdminBrand(res.data?.data)
}

export const deleteAdminBrand = async (id) => {
  const res = await api.delete(`/admin/brands/${id}`)
  return res.data
}

export const getAdminOrders = async (params = {}) => {
  const res = await api.get('/admin/orders', { params })
  const payload = res.data || {}
  const items = Array.isArray(payload?.data) ? payload.data : []

  return {
    data: items.map(mapOrder),
    total: payload.total || items.length,
    current_page: payload.current_page || 1,
    last_page: payload.last_page || 1,
    per_page: payload.per_page || params.per_page || 10,
    summary: {
      total_orders: Number(payload?.summary?.total_orders ?? payload.total ?? items.length),
      pending_payment_orders: Number(payload?.summary?.pending_payment_orders ?? 0),
      paid_orders: Number(payload?.summary?.paid_orders ?? 0),
    },
  }
}

export const updateAdminOrderStatus = async (id, payload) => {
  const res = await api.patch(`/orders/${id}/status`, payload)
  return mapOrder(res.data?.data || res.data)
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
    created_at: product.created_at || null,
    updated_at: product.updated_at || null,
    created_by_name: product.created_by_name || product.creator?.name || '',
    updated_by_name: product.updated_by_name || product.updater?.name || '',
    price: Number(product.price ?? 0),
    stock: Number(product.total_stock ?? product.stock ?? 0),
    legacy_stock: Number(product.stock ?? 0),
    image: product.image || '',
    image_url: product.image_url || null,
    is_active: Boolean(product.is_active),
    category_id: product.category_id ?? product.category?.id ?? '',
    brand_id: product.brand_id ?? product.brand?.id ?? '',
    primary_supplier_id: product.primary_supplier_id ?? product.primarySupplier?.id ?? '',
    category_name: product.category?.name || '-',
    brand_name: product.brand?.name || '-',
    supplier_name: product.primary_supplier_name || product.primarySupplier?.name || '-',
    supplier_code: product.primary_supplier_code || product.primarySupplier?.code || '',
    has_direct_supplier: Boolean(product.has_direct_supplier ?? Boolean(product.primary_supplier_id ?? product.primarySupplier?.id)),
    has_effective_supplier_assignment: Boolean(
      product.has_effective_supplier_assignment
      ?? product.primary_supplier_id
      ?? product.primarySupplier?.id
    ),
    variants_with_supplier_count: Number(product.variants_with_supplier_count ?? 0),
    variants_missing_supplier_count: Number(product.variants_missing_supplier_count ?? 0),
    variants_inheriting_product_supplier_count: Number(product.variants_inheriting_product_supplier_count ?? 0),
    has_purchase_history: Boolean(product.has_purchase_history ?? false),
    has_cost_basis_history: Boolean(product.has_cost_basis_history ?? false),
    operational_status: product.operational_status || 'needs_supplier',
    operational_warnings: Array.isArray(product.operational_warnings) ? product.operational_warnings : [],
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
  primary_supplier_id: variant.primary_supplier_id ?? variant.primarySupplier?.id ?? '',
  supplier_name: variant.primary_supplier_name || variant.primarySupplier?.name || '',
  supplier_code: variant.primary_supplier_code || variant.primarySupplier?.code || '',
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
  primary_supplier_id: payload.primary_supplier_id ? Number(payload.primary_supplier_id) : null,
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
    suppliers: Array.isArray(res.data?.suppliers) ? res.data.suppliers : [],
    catalog_audit: res.data?.catalog_audit || {
      total_products: 0,
      active_products: 0,
      total_variants: 0,
      total_suppliers: 0,
      products_missing_supplier: 0,
      variants_missing_supplier: 0,
      products_with_purchase_history: 0,
      products_with_cost_basis: 0,
      products_ready_for_operations: 0,
      products_needing_review: 0,
    },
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
    primary_supplier_id: payload.primary_supplier_id ? Number(payload.primary_supplier_id) : null,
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
    primary_supplier_id: payload.primary_supplier_id ? Number(payload.primary_supplier_id) : null,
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

const mapAdminSupplier = (supplier) => ({
  id: supplier.id,
  name: supplier.name || '',
  code: supplier.code || '',
  contact_person: supplier.contact_person || '',
  email: supplier.email || '',
  phone: supplier.phone || '',
  province: supplier.province || '',
  city: supplier.city || '',
  address: supplier.address || '',
  notes: supplier.notes || '',
  is_active: Boolean(supplier.is_active ?? true),
  inventory_movements_count: Number(supplier.inventory_movements_count ?? 0),
  linked_brands_count: Number(supplier.linked_brands_count ?? 0),
  linked_products_count: Number(supplier.linked_products_count ?? 0),
  linked_variants_count: Number(supplier.linked_variants_count ?? 0),
  direct_products_count: Number(supplier.direct_products_count ?? 0),
  direct_variants_count: Number(supplier.direct_variants_count ?? 0),
  inherited_variants_count: Number(supplier.inherited_variants_count ?? 0),
  linked_brand_names: Array.isArray(supplier.linked_brand_names) ? supplier.linked_brand_names : [],
  linked_product_names: Array.isArray(supplier.linked_product_names) ? supplier.linked_product_names : [],
  linked_variant_labels: Array.isArray(supplier.linked_variant_labels) ? supplier.linked_variant_labels : [],
  created_at: supplier.created_at || null,
  updated_at: supplier.updated_at || null,
  created_by_name: supplier.created_by_name || supplier.creator?.name || '',
  updated_by_name: supplier.updated_by_name || supplier.updater?.name || '',
  _raw: supplier,
})

const normalizeAdminSupplierPayload = (payload = {}) => ({
  name: payload.name?.trim() || '',
  code: payload.code?.trim() || null,
  contact_person: payload.contact_person?.trim() || null,
  email: payload.email?.trim() || null,
  phone: payload.phone?.trim() || null,
  province: payload.province?.trim() || null,
  city: payload.city?.trim() || null,
  address: payload.address?.trim() || null,
  notes: payload.notes?.trim() || null,
  is_active: Boolean(payload.is_active),
})

export const getAdminSuppliers = async (params = {}) => {
  const res = await api.get('/admin/suppliers', { params })
  const payload = res.data || {}
  const items = Array.isArray(payload?.data) ? payload.data : []

  return {
    data: items.map(mapAdminSupplier),
    total: payload.total || items.length,
    current_page: payload.current_page || 1,
    last_page: payload.last_page || 1,
    per_page: payload.per_page || params.per_page || 10,
  }
}

export const getAdminSupplierOptions = async () => {
  const res = await api.get('/admin/suppliers/options')
  const items = Array.isArray(res.data?.data) ? res.data.data : []
  return items.map(mapAdminSupplier)
}

export const createAdminSupplier = async (payload) => {
  const res = await api.post('/admin/suppliers', normalizeAdminSupplierPayload(payload))
  return mapAdminSupplier(res.data?.data)
}

export const updateAdminSupplier = async (id, payload) => {
  const res = await api.put(`/admin/suppliers/${id}`, normalizeAdminSupplierPayload(payload))
  return mapAdminSupplier(res.data?.data)
}

export const deleteAdminSupplier = async (id) => {
  const res = await api.delete(`/admin/suppliers/${id}`)
  return res.data
}

const mapInventoryMovement = (movement) => ({
  id: movement.id,
  type: movement.type || '',
  direction: movement.direction || 'neutral',
  quantity: Number(movement.quantity ?? 0),
  stock_before: Number(movement.stock_before ?? 0),
  stock_after: Number(movement.stock_after ?? 0),
  target_type: movement.target_type || 'product',
  product_id: movement.product_id ?? null,
  variant_id: movement.variant_id ?? null,
  product_name: movement.product_name || '',
  variant_name: movement.variant_name || '',
  target_label: movement.target_label || '',
  sku: movement.sku || '',
  supplier_id: movement.supplier_id ?? null,
  supplier_name: movement.supplier_name || '',
  supplier_code: movement.supplier_code || '',
  reference_type: movement.reference_type || '',
  reference_id: movement.reference_id ?? null,
  notes: movement.notes || '',
  metadata: movement.metadata || null,
  created_at: movement.created_at || null,
  created_by_name: movement.created_by_name || '',
  _raw: movement,
})

export const getAdminInventorySummary = async () => {
  const res = await api.get('/admin/inventory/summary')
  const data = res.data?.data || {}

  return {
    total_units: Number(data.total_units ?? 0),
    low_stock_items: Number(data.low_stock_items ?? 0),
    simple_products: Number(data.simple_products ?? 0),
    variant_skus: Number(data.variant_skus ?? 0),
    active_suppliers: Number(data.active_suppliers ?? 0),
    recent_movements: Array.isArray(data.recent_movements) ? data.recent_movements.map(mapInventoryMovement) : [],
  }
}

export const getAdminInventoryLowStock = async (params = {}) => {
  const res = await api.get('/admin/inventory/low-stock', { params })
  const items = Array.isArray(res.data?.data) ? res.data.data : []

  return items.map((item) => ({
    type: item.type || 'product',
    product_id: item.product_id ?? null,
    variant_id: item.variant_id ?? null,
    label: item.label || '',
    sku: item.sku || '',
    stock: Number(item.stock ?? 0),
    threshold: Number(item.threshold ?? 0),
    supplier_name: item.supplier_name || '',
    supplier_code: item.supplier_code || '',
    _raw: item,
  }))
}

export const getAdminInventoryMovements = async (params = {}) => {
  const res = await api.get('/admin/inventory/movements', { params })
  const payload = res.data || {}
  const items = Array.isArray(payload?.data) ? payload.data : []

  return {
    data: items.map(mapInventoryMovement),
    total: payload.total || items.length,
    current_page: payload.current_page || 1,
    last_page: payload.last_page || 1,
    per_page: payload.per_page || params.per_page || 12,
  }
}

export const getAdminInventoryOptions = async () => {
  const res = await api.get('/admin/inventory/options')
  const data = res.data?.data || {}

  return {
    products: Array.isArray(data.products) ? data.products : [],
    suppliers: Array.isArray(data.suppliers) ? data.suppliers.map(mapAdminSupplier) : [],
    movement_types: Array.isArray(data.movement_types) ? data.movement_types : [],
  }
}

export const createAdminInventoryStockIn = async (payload) => {
  const res = await api.post('/admin/inventory/stock-in', payload)
  return mapInventoryMovement(res.data?.data)
}

export const createAdminInventoryStockOut = async (payload) => {
  const res = await api.post('/admin/inventory/stock-out', payload)
  return mapInventoryMovement(res.data?.data)
}

export const createAdminInventoryAdjustment = async (payload) => {
  const res = await api.post('/admin/inventory/adjustments', payload)
  return mapInventoryMovement(res.data?.data)
}

const mapStockOpname = (stockOpname) => ({
  id: stockOpname.id,
  opname_number: stockOpname.opname_number || '',
  status: stockOpname.status || 'draft',
  notes: stockOpname.notes || '',
  started_at: stockOpname.started_at || null,
  applied_at: stockOpname.applied_at || null,
  created_at: stockOpname.created_at || null,
  updated_at: stockOpname.updated_at || null,
  created_by_name: stockOpname.created_by_name || '',
  updated_by_name: stockOpname.updated_by_name || '',
  applied_by_name: stockOpname.applied_by_name || '',
  items_count: Number(stockOpname.items_count ?? 0),
  total_system_stock: Number(stockOpname.total_system_stock ?? 0),
  total_counted_stock: Number(stockOpname.total_counted_stock ?? 0),
  total_difference: Number(stockOpname.total_difference ?? 0),
  items: Array.isArray(stockOpname.items)
    ? stockOpname.items.map((item) => ({
        id: item.id,
        target_type: item.target_type || 'product',
        product_id: item.product_id ?? null,
        variant_id: item.variant_id ?? null,
        product_name: item.product_name || '',
        variant_name: item.variant_name || '',
        target_label: item.target_label || '',
        sku: item.sku || '',
        supplier_id: item.supplier_id ?? null,
        supplier_name: item.supplier_name || '',
        supplier_code: item.supplier_code || '',
        system_stock: Number(item.system_stock ?? 0),
        counted_stock: Number(item.counted_stock ?? 0),
        difference: Number(item.difference ?? 0),
        notes: item.notes || '',
      }))
    : [],
  _raw: stockOpname,
})

const normalizeStockOpnamePayload = (payload = {}) => ({
  notes: payload.notes?.trim() || null,
  items: Array.isArray(payload.items)
    ? payload.items.map((item) => ({
        target_type: item.target_type === 'variant' ? 'variant' : 'product',
        product_id: Number(item.product_id),
        ...(item.variant_id ? { variant_id: Number(item.variant_id) } : {}),
        counted_stock: Number(item.counted_stock || 0),
        notes: item.notes?.trim() || null,
      }))
    : [],
})

export const getAdminStockOpnames = async (params = {}) => {
  const res = await api.get('/admin/stock-opnames', { params })
  const payload = res.data || {}
  const items = Array.isArray(payload?.data) ? payload.data : []

  return {
    data: items.map(mapStockOpname),
    total: payload.total || items.length,
    current_page: payload.current_page || 1,
    last_page: payload.last_page || 1,
    per_page: payload.per_page || params.per_page || 10,
  }
}

export const getAdminStockOpnameOptions = async () => {
  const res = await api.get('/admin/stock-opnames/options')
  const data = res.data?.data || {}

  return {
    products: Array.isArray(data.products) ? data.products : [],
    suppliers: Array.isArray(data.suppliers) ? data.suppliers.map(mapAdminSupplier) : [],
    statuses: Array.isArray(data.statuses) ? data.statuses : [],
  }
}

export const createAdminStockOpname = async (payload) => {
  const res = await api.post('/admin/stock-opnames', normalizeStockOpnamePayload(payload))
  return mapStockOpname(res.data?.data)
}

export const updateAdminStockOpname = async (id, payload) => {
  const res = await api.put(`/admin/stock-opnames/${id}`, normalizeStockOpnamePayload(payload))
  return mapStockOpname(res.data?.data)
}

export const applyAdminStockOpname = async (id) => {
  const res = await api.post(`/admin/stock-opnames/${id}/apply`)
  return mapStockOpname(res.data?.data)
}

export const getAdminProfitReport = async (params = {}) => {
  const res = await api.get('/admin/reports/profit', { params })
  const items = Array.isArray(res.data?.data) ? res.data.data : []
  const meta = res.data?.meta || {}

  return {
    data: items.map((item) => ({
      key: item.key || '',
      type: item.type || 'product',
      product_id: item.product_id ?? null,
      variant_id: item.variant_id ?? null,
      label: item.label || '',
      sku: item.sku || '',
      supplier_id: item.supplier_id ?? null,
      supplier_name: item.supplier_name || '',
      supplier_code: item.supplier_code || '',
      is_active: Boolean(item.is_active ?? true),
      selling_price: Number(item.selling_price ?? 0),
      current_stock: Number(item.current_stock ?? 0),
      received_units: Number(item.received_units ?? 0),
      total_purchase_cost: Number(item.total_purchase_cost ?? 0),
      avg_purchase_cost: Number(item.avg_purchase_cost ?? 0),
      last_purchase_cost: Number(item.last_purchase_cost ?? 0),
      sold_units_paid: Number(item.sold_units_paid ?? 0),
      paid_revenue: Number(item.paid_revenue ?? 0),
      gross_merchandise_revenue: Number(item.gross_merchandise_revenue ?? 0),
      allocated_discount: Number(item.allocated_discount ?? 0),
      net_merchandise_revenue: Number(item.net_merchandise_revenue ?? item.paid_revenue ?? 0),
      allocated_payment_gateway_fee: Number(item.allocated_payment_gateway_fee ?? 0),
      allocated_shipping_subsidy_cost: Number(item.allocated_shipping_subsidy_cost ?? 0),
      allocated_packaging_cost: Number(item.allocated_packaging_cost ?? 0),
      allocated_other_operational_cost: Number(item.allocated_other_operational_cost ?? 0),
      allocated_operational_cost_total: Number(item.allocated_operational_cost_total ?? 0),
      estimated_cogs_paid: Number(item.estimated_cogs_paid ?? 0),
      estimated_gross_profit_paid: Number(item.estimated_gross_profit_paid ?? 0),
      estimated_net_profit_paid: Number(item.estimated_net_profit_paid ?? item.estimated_gross_profit_paid ?? 0),
      sold_units_snapshotted: Number(item.sold_units_snapshotted ?? 0),
      sold_units_fallback_estimated: Number(item.sold_units_fallback_estimated ?? 0),
      margin_per_unit: Number(item.margin_per_unit ?? 0),
      margin_percent: Number(item.margin_percent ?? 0),
      inventory_cost_estimate: Number(item.inventory_cost_estimate ?? 0),
      inventory_retail_value: Number(item.inventory_retail_value ?? 0),
      inventory_margin_potential: Number(item.inventory_margin_potential ?? 0),
      _raw: item,
    })),
    meta: {
      tracked_items: Number(meta.tracked_items ?? 0),
      items_with_cost_basis: Number(meta.items_with_cost_basis ?? 0),
      items_without_cost_basis: Number(meta.items_without_cost_basis ?? 0),
      sold_units_paid: Number(meta.sold_units_paid ?? 0),
      sold_units_snapshotted: Number(meta.sold_units_snapshotted ?? 0),
      sold_units_fallback_estimated: Number(meta.sold_units_fallback_estimated ?? 0),
      gross_merchandise_revenue: Number(meta.gross_merchandise_revenue ?? 0),
      allocated_discount: Number(meta.allocated_discount ?? 0),
      net_merchandise_revenue: Number(meta.net_merchandise_revenue ?? meta.paid_revenue ?? 0),
      shipping_revenue_collected: Number(meta.shipping_revenue_collected ?? 0),
      customer_paid_total: Number(meta.customer_paid_total ?? 0),
      payment_gateway_fee_total: Number(meta.payment_gateway_fee_total ?? 0),
      shipping_subsidy_cost_total: Number(meta.shipping_subsidy_cost_total ?? 0),
      packaging_cost_total: Number(meta.packaging_cost_total ?? 0),
      other_operational_cost_total: Number(meta.other_operational_cost_total ?? 0),
      operational_cost_total: Number(meta.operational_cost_total ?? 0),
      paid_revenue: Number(meta.paid_revenue ?? 0),
      estimated_cogs_paid: Number(meta.estimated_cogs_paid ?? 0),
      estimated_gross_profit_paid: Number(meta.estimated_gross_profit_paid ?? 0),
      estimated_net_profit_paid: Number(meta.estimated_net_profit_paid ?? meta.estimated_gross_profit_paid ?? 0),
      inventory_cost_estimate: Number(meta.inventory_cost_estimate ?? 0),
      inventory_retail_value: Number(meta.inventory_retail_value ?? 0),
      inventory_margin_potential: Number(meta.inventory_margin_potential ?? 0),
      average_margin_percent: Number(meta.average_margin_percent ?? 0),
    },
  }
}

const mapPurchaseOrder = (purchaseOrder) => ({
  id: purchaseOrder.id,
  po_number: purchaseOrder.po_number || '',
  supplier_id: purchaseOrder.supplier_id ?? null,
  supplier_name: purchaseOrder.supplier_name || '',
  supplier_code: purchaseOrder.supplier_code || '',
  status: purchaseOrder.status || 'draft',
  ordered_at: purchaseOrder.ordered_at || null,
  expected_at: purchaseOrder.expected_at || null,
  received_at: purchaseOrder.received_at || null,
  notes: purchaseOrder.notes || '',
  created_at: purchaseOrder.created_at || null,
  updated_at: purchaseOrder.updated_at || null,
  created_by_name: purchaseOrder.created_by_name || '',
  updated_by_name: purchaseOrder.updated_by_name || '',
  total_ordered: Number(purchaseOrder.total_ordered ?? 0),
  total_received: Number(purchaseOrder.total_received ?? 0),
  has_received_items: Boolean(purchaseOrder.has_received_items),
  items: Array.isArray(purchaseOrder.items)
    ? purchaseOrder.items.map((item) => ({
        id: item.id,
        product_id: item.product_id ?? null,
        variant_id: item.variant_id ?? null,
        product_name: item.product_name || '',
        variant_name: item.variant_name || '',
        target_label: item.target_label || '',
        sku: item.sku || '',
        qty_ordered: Number(item.qty_ordered ?? 0),
        qty_received: Number(item.qty_received ?? 0),
        qty_remaining: Number(item.qty_remaining ?? 0),
        unit_cost: Number(item.unit_cost ?? 0),
      }))
    : [],
  _raw: purchaseOrder,
})

export const getAdminPurchaseOrders = async (params = {}) => {
  const res = await api.get('/admin/purchase-orders', { params })
  const payload = res.data || {}
  const items = Array.isArray(payload?.data) ? payload.data : []

  return {
    data: items.map(mapPurchaseOrder),
    total: payload.total || items.length,
    current_page: payload.current_page || 1,
    last_page: payload.last_page || 1,
    per_page: payload.per_page || params.per_page || 10,
  }
}

export const getAdminPurchaseOrderOptions = async () => {
  const res = await api.get('/admin/purchase-orders/options')
  const data = res.data?.data || {}

  return {
    suppliers: Array.isArray(data.suppliers) ? data.suppliers.map(mapAdminSupplier) : [],
    products: Array.isArray(data.products) ? data.products : [],
    statuses: Array.isArray(data.statuses) ? data.statuses : [],
  }
}

export const getAdminPurchaseOrderAnalytics = async (params = {}) => {
  const res = await api.get('/admin/purchase-orders/analytics', { params })
  const data = res.data?.data || {}

  return {
    total_purchase_orders: Number(data.total_purchase_orders ?? 0),
    total_received_units: Number(data.total_received_units ?? 0),
    total_spend: Number(data.total_spend ?? 0),
    active_suppliers: Number(data.active_suppliers ?? 0),
    average_unit_cost: Number(data.average_unit_cost ?? 0),
    top_items: Array.isArray(data.top_items) ? data.top_items : [],
    supplier_breakdown: Array.isArray(data.supplier_breakdown) ? data.supplier_breakdown : [],
  }
}

const normalizePurchaseOrderPayload = (payload = {}) => ({
  supplier_id: Number(payload.supplier_id),
  status: payload.status || 'submitted',
  ordered_at: payload.ordered_at || null,
  expected_at: payload.expected_at || null,
  notes: payload.notes?.trim() || null,
  items: Array.isArray(payload.items)
    ? payload.items.map((item) => ({
        ...(item.id ? { id: Number(item.id) } : {}),
        target_type: item.target_type === 'variant' ? 'variant' : 'product',
        product_id: Number(item.product_id),
        ...(item.variant_id ? { variant_id: Number(item.variant_id) } : {}),
        qty_ordered: Number(item.qty_ordered || 0),
        unit_cost:
          item.unit_cost === '' || item.unit_cost === null || item.unit_cost === undefined
            ? 0
            : Number(item.unit_cost),
      }))
    : [],
})

export const createAdminPurchaseOrder = async (payload) => {
  const res = await api.post('/admin/purchase-orders', normalizePurchaseOrderPayload(payload))
  return mapPurchaseOrder(res.data?.data)
}

export const updateAdminPurchaseOrder = async (id, payload) => {
  const res = await api.put(`/admin/purchase-orders/${id}`, normalizePurchaseOrderPayload(payload))
  return mapPurchaseOrder(res.data?.data)
}

export const receiveAdminPurchaseOrder = async (id, payload) => {
  const res = await api.post(`/admin/purchase-orders/${id}/receive`, {
    items: Array.isArray(payload.items)
      ? payload.items.map((item) => ({
          id: Number(item.id),
          qty_received: Number(item.qty_received || 0),
        }))
      : [],
    notes: payload.notes?.trim() || null,
  })

  return mapPurchaseOrder(res.data?.data)
}
