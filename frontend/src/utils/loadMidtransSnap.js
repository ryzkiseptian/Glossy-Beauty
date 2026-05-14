const SNAP_SCRIPT_ID = 'midtrans-snap-script'

let activeConfigKey = null
let activeLoadPromise = null

function ensureBrowser() {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    throw new Error('Snap.js can only be loaded in the browser.')
  }
}

function buildConfigKey(snapJsUrl, clientKey) {
  return `${snapJsUrl}::${clientKey}`
}

function removeScript(script) {
  if (script?.parentNode) {
    script.parentNode.removeChild(script)
  }
}

function resetActiveLoader() {
  activeConfigKey = null
  activeLoadPromise = null
}

export function loadMidtransSnap({ snapJsUrl, clientKey }) {
  ensureBrowser()

  if (!snapJsUrl || !clientKey) {
    throw new Error('Midtrans client configuration is incomplete.')
  }

  const configKey = buildConfigKey(snapJsUrl, clientKey)

  if (window.snap && activeConfigKey === configKey) {
    return Promise.resolve(window.snap)
  }

  const existing = document.getElementById(SNAP_SCRIPT_ID)

  if (existing) {
    const matchesConfig =
      existing.getAttribute('src') === snapJsUrl &&
      existing.getAttribute('data-client-key') === clientKey

    if (!matchesConfig) {
      removeScript(existing)
      resetActiveLoader()
    } else {
      if (window.snap) {
        activeConfigKey = configKey
        return Promise.resolve(window.snap)
      }

      if (existing.getAttribute('data-loaded') === 'true') {
        removeScript(existing)
        resetActiveLoader()
      } else if (activeLoadPromise && activeConfigKey === configKey) {
        return activeLoadPromise
      } else {
        activeConfigKey = configKey
        activeLoadPromise = new Promise((resolve, reject) => {
          existing.addEventListener('load', () => {
            existing.setAttribute('data-loaded', 'true')

            if (!window.snap) {
              resetActiveLoader()
              reject(new Error('Snap.js Midtrans berhasil dimuat, tetapi objek pembayaran tidak tersedia.'))
              return
            }

            resolve(window.snap)
          }, { once: true })

          existing.addEventListener('error', () => {
            existing.setAttribute('data-loaded', 'error')
            removeScript(existing)
            resetActiveLoader()
            reject(new Error('Gagal memuat Snap.js Midtrans.'))
          }, { once: true })
        })

        return activeLoadPromise
      }
    }
  }

  activeConfigKey = configKey
  activeLoadPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.id = SNAP_SCRIPT_ID
    script.src = snapJsUrl
    script.type = 'text/javascript'
    script.setAttribute('data-client-key', clientKey)
    script.setAttribute('data-loaded', 'false')
    script.async = true
    script.onload = () => {
      script.setAttribute('data-loaded', 'true')

      if (!window.snap) {
        removeScript(script)
        resetActiveLoader()
        reject(new Error('Snap.js Midtrans berhasil dimuat, tetapi objek pembayaran tidak tersedia.'))
        return
      }

      resolve(window.snap)
    }
    script.onerror = () => {
      script.setAttribute('data-loaded', 'error')
      removeScript(script)
      resetActiveLoader()
      reject(new Error('Gagal memuat Snap.js Midtrans.'))
    }

    document.body.appendChild(script)
  })

  return activeLoadPromise
}
