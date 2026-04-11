import api from './axios'
 
export const login = (data) =>
  api.post('/login', data).then(r => r.data)
 
export const register = (data) =>
  api.post('/register', data).then(r => r.data)
 
export const logout = () =>
  api.post('/logout').then(r => r.data)
 
export const getProfile = () =>
  api.get('/me').then(r => r.data)
 
export const updateProfile = (data) =>
  api.put('/me', data).then(r => r.data)
 