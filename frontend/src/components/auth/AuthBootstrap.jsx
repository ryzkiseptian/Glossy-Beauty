import { useEffect } from 'react'
import { getMe } from '../../services/auth'
import { useAuthStore } from '../../store/authStore'

let authBootstrapPromise = null

const syncAuthSession = async ({ setSession, clearAuth, markHydrated }) => {
  if (authBootstrapPromise) {
    return authBootstrapPromise
  }

  authBootstrapPromise = (async () => {
    try {
      const nextUser = await getMe()
      setSession(nextUser, { markRecent: false })
    } catch {
      clearAuth()
    } finally {
      markHydrated()
    }
  })()

  try {
    await authBootstrapPromise
  } finally {
    authBootstrapPromise = null
  }
}

export default function AuthBootstrap({ children }) {
  const setSession = useAuthStore((state) => state.setSession)
  const markHydrated = useAuthStore((state) => state.markHydrated)
  const clearAuth = useAuthStore((state) => state.logout)
  const hydrated = useAuthStore((state) => state.hydrated)

  useEffect(() => {
    if (hydrated) {
      return undefined
    }

    let cancelled = false

    syncAuthSession({ setSession, clearAuth, markHydrated }).catch(() => {
      if (!cancelled) {
        markHydrated()
      }
    })

    return () => {
      cancelled = true
    }
  }, [hydrated, setSession, markHydrated, clearAuth])

  return children
}
