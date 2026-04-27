const DEFAULT_API_URL = '/api'

export function normalizeApiBaseUrl(value = '') {
  if (typeof value !== 'string') return ''

  const normalized = value.trim().replace(/\/+$/, '')

  if (!normalized) return ''

  return /\/api$/i.test(normalized) ? normalized : `${normalized}/api`
}

export function getApiBaseUrl() {
  const envUrl = normalizeApiBaseUrl(import.meta.env.VITE_API_URL || '')

  return envUrl || DEFAULT_API_URL
}

export function getApiOrigin() {
  const baseUrl = getApiBaseUrl()

  if (baseUrl === DEFAULT_API_URL) {
    return ''
  }

  return baseUrl.replace(/\/api$/i, '')
}
