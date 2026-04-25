import axios from 'axios'
import api from './axios'
import { useAuthStore } from '../store/authStore'

const publicApi = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'https://api.glossybeauty.site/api',
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
  withCredentials: true,
})

const authConfig = (token) => {
  const activeToken = (token ?? useAuthStore.getState().token ?? '').trim()

  if (!activeToken) return {}

  return {
    headers: { Authorization: `Bearer ${activeToken}` },
  }
}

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

export const logout = async (token) => {
  const res = await api.post('/logout', {}, authConfig(token))
  return res.data
}

export const updateProfile = async (data, token) => {
  const res = await api.put('/profile', data, authConfig(token))
  return res.data
}

export const getMe = async (token) => {
  const res = await api.get('/me', authConfig(token))
  return res.data
}
