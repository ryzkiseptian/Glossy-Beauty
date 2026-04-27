const STORAGE_KEY = 'glossy-post-login-path'

export function extractPendingPostLoginPath(locationState) {
  const from = locationState?.from

  if (!from?.pathname || !from.pathname.startsWith('/')) {
    return null
  }

  return `${from.pathname}${from.search || ''}`
}

export function savePendingPostLoginPath(path) {
  if (typeof window === 'undefined' || !path || !path.startsWith('/')) return

  window.sessionStorage.setItem(STORAGE_KEY, path)
}

export function readPendingPostLoginPath() {
  if (typeof window === 'undefined') return null

  const value = window.sessionStorage.getItem(STORAGE_KEY)

  return value && value.startsWith('/') ? value : null
}

export function clearPendingPostLoginPath() {
  if (typeof window === 'undefined') return

  window.sessionStorage.removeItem(STORAGE_KEY)
}
