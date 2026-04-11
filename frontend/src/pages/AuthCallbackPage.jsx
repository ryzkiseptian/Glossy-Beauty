
import { useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useAuthStore } from '../store/authStore'
import api from '../api/axios'
 
export default function AuthCallbackPage() {
  const [params]  = useSearchParams()
  const navigate  = useNavigate()
  const setAuth   = useAuthStore(s => s.setAuth)
 
  useEffect(() => {
    const token = params.get('token')
    if (!token) return navigate('/login')
 
    // Simpan token dulu, lalu ambil data user
    useAuthStore.setState({ token })
    api.get('/me').then(({ data }) => {
      setAuth(data, token)
      navigate('/')
    }).catch(() => navigate('/login'))
  }, [])
 
  return (
    <div className="min-h-screen flex items-center justify-center bg-pink-50">
      <p className="text-pink-500 font-medium">Memproses login Google...</p>
    </div>
  )
}