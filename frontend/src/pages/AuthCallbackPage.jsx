import { useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { PageLoader } from '../components/ui/PageState'

export default function AuthCallbackPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()

  useEffect(() => {
    const step = params.get('step')
    const email = params.get('email')
    const error = params.get('error')
    const retryAfter = params.get('retry_after')

    if (step === 'otp_required' && email) {
      const nextParams = new URLSearchParams({
        step: 'otp',
        email,
      })

      if (retryAfter) nextParams.set('retry_after', retryAfter)
      if (error) nextParams.set('error', error)

      navigate(`/login?${nextParams.toString()}`, { replace: true })
      return
    }

    navigate(`/login?error=${error || 'no_token'}`, { replace: true })
  }, [params, navigate])

  return (
    <PageLoader label="Menyelesaikan proses login..." />
  )
}
