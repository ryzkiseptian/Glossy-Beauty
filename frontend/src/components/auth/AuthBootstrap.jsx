import { useEffect, useState } from 'react'
import { getMe } from '../../services/auth'
import { useAuthStore } from '../../store/authStore'
import { PageLoader } from '../ui/PageState'

export default function AuthBootstrap({ children }) {
  const setSession = useAuthStore((state) => state.setSession)
  const markHydrated = useAuthStore((state) => state.markHydrated)
  const clearAuth = useAuthStore((state) => state.logout)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let cancelled = false

    const syncSession = async () => {
      try {
        const nextUser = await getMe()

        if (cancelled) return

        setSession(nextUser, { markRecent: false })
      } catch {
        if (cancelled) return

        clearAuth()
      } finally {
        if (!cancelled) {
          markHydrated()
          setReady(true)
        }
      }
    }

    syncSession()

    return () => {
      cancelled = true
    }
  }, [setSession, markHydrated, clearAuth])

  if (!ready) {
    return <PageLoader label="Menyinkronkan sesi akun..." />
  }

  return children
}
