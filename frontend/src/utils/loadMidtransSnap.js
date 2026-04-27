const SNAP_SCRIPT_ID = 'midtrans-snap-script'

function ensureBrowser() {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    throw new Error('Snap.js can only be loaded in the browser.')
  }
}

export function loadMidtransSnap({ snapJsUrl, clientKey }) {
  ensureBrowser()

  if (!snapJsUrl || !clientKey) {
    throw new Error('Midtrans client configuration is incomplete.')
  }

  const existing = document.getElementById(SNAP_SCRIPT_ID)

  if (existing) {
    const matchesConfig =
      existing.getAttribute('src') === snapJsUrl &&
      existing.getAttribute('data-client-key') === clientKey

    if (window.snap && matchesConfig) {
      return Promise.resolve(window.snap)
    }

    if (!matchesConfig) {
      existing.remove()
    } else {
      return new Promise((resolve, reject) => {
        existing.addEventListener('load', () => resolve(window.snap), { once: true })
        existing.addEventListener('error', () => reject(new Error('Gagal memuat Snap.js Midtrans.')), { once: true })
      })
    }
  }

  return new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.id = SNAP_SCRIPT_ID
    script.src = snapJsUrl
    script.type = 'text/javascript'
    script.setAttribute('data-client-key', clientKey)
    script.async = true
    script.onload = () => resolve(window.snap)
    script.onerror = () => reject(new Error('Gagal memuat Snap.js Midtrans.'))

    document.body.appendChild(script)
  })
}
