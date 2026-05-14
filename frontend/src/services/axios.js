import axios from 'axios'
import { getApiBaseUrl } from '../config/api'

const api = axios.create({
  baseURL: getApiBaseUrl(),
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
  },
  withCredentials: true,
})

api.interceptors.response.use(
  (response) => response,
  (error) => Promise.reject(error)
)

export default api
