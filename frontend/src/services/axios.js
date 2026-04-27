import axios from 'axios'
import { useAuthStore } from '../store/authStore'
import { getApiBaseUrl } from '../config/api'

const api = axios.create({
  baseURL: getApiBaseUrl(),
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
  },
  withCredentials: true,
})

const AUTH_EXCLUDED_PATHS = ['/login', '/verify-otp', '/register', '/resend-otp', '/me', '/logout']

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const state = useAuthStore.getState()
    const requestUrl = error.config?.url || ''
    const isAuthExcluded = AUTH_EXCLUDED_PATHS.some((path) => requestUrl.includes(path))
    const is401 = error.response?.status === 401

    if (!state.hydrated) {
      return Promise.reject(error)
    }

    if (
      is401 &&
      !state.recentlyLoggedIn &&
      !isAuthExcluded &&
      state.user
    ) {
      useAuthStore.getState().logout()
      window.location.href = '/login'
    }

    return Promise.reject(error)
  }
)

export default api
