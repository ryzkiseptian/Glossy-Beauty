import axios from 'axios'
import api from './axios'
import { getApiBaseUrl } from '../config/api'

const publicApi = axios.create({
  baseURL: getApiBaseUrl(),
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
  },
  withCredentials: true,
})

const normalizePayload = (payload) => {
  if (typeof payload !== 'string') return payload

  try {
    return JSON.parse(payload)
  } catch {
    return payload
  }
}

export const login = async (form) => {
  const res = await publicApi.post('/login', form)
  return normalizePayload(res.data)
}

export const register = async (form) => {
  const res = await publicApi.post('/register', form)
  return normalizePayload(res.data)
}

export const verifyOtp = async (data) => {
  const res = await publicApi.post('/verify-otp', data)
  return normalizePayload(res.data)
}

export const resendOtp = async (data) => {
  const res = await publicApi.post('/resend-otp', data)
  return normalizePayload(res.data)
}

export const logout = async () => {
  const res = await api.post('/logout')
  return res.data
}

export const updateProfile = async (data) => {
  const res = await api.put('/profile', data)
  return res.data
}

export const getMe = async () => {
  const res = await api.get('/me')
  return res.data
}
