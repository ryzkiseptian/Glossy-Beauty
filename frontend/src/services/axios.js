import axios from 'axios'
import { useAuthStore } from '../store/authStore'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'https://api.glossybeauty.site/api',
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
  },
  // ❗ kalau pure bearer token, ini optional
  withCredentials: false,
})

const AUTH_EXCLUDED_PATHS = ['/login', '/verify-otp', '/register', '/resend-otp']

const getStoredToken = () => {
  const state = useAuthStore.getState()

  if (state.token) return state.token

  if (typeof window === 'undefined') return null

  try {
    const persisted = JSON.parse(localStorage.getItem('glossy-auth') || '{}')
    return persisted?.state?.token || null
  } catch {
    return null
  }
}

// REQUEST INTERCEPTOR
api.interceptors.request.use((config) => {
  const token = getStoredToken()

  config.headers = config.headers || {}
  const existingAuthHeader =
    config.headers.Authorization || config.headers.authorization

  if (!existingAuthHeader && token) {
    config.headers.Authorization = `Bearer ${token}`
  }

  return config
})

// RESPONSE INTERCEPTOR
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const state = useAuthStore.getState()
    const token = getStoredToken()

    const requestUrl = error.config?.url || ''
    const isAuthExcluded = AUTH_EXCLUDED_PATHS.some((path) => requestUrl.includes(path))
    const hadAuthHeader = Boolean(
      error.config?.headers?.Authorization || error.config?.headers?.authorization
    )

    const is401 = error.response?.status === 401

    // 🚫 kalau belum hydrated → jangan ngapa-ngapain
    if (!state.hydrated) {
      return Promise.reject(error)
    }

    // 🔁 retry sekali (kalau token ada & belum retry)
    if (
      is401 &&
      !error.config?._authRetry &&
      !isAuthExcluded &&
      hadAuthHeader &&
      token
    ) {
      error.config._authRetry = true

      error.config.headers = error.config.headers || {}
      error.config.headers.Authorization = `Bearer ${token}`

      return api(error.config)
    }

    // 🚨 logout hanya kalau:
    // - bukan baru login
    // - ada token
    // - bukan auth endpoint
    if (
      is401 &&
      !state.recentlyLoggedIn &&
      !isAuthExcluded &&
      hadAuthHeader &&
      token
    ) {
      useAuthStore.getState().logout()
      window.location.href = '/login'
    }

    return Promise.reject(error)
  }
)

export default api
