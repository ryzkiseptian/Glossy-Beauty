import { create } from 'zustand'

let recentLoginTimer = null

export const useAuthStore = create((set, get) => ({
  user: null,
  hydrated: false,
  recentlyLoggedIn: false,

  markHydrated: () => set({ hydrated: true }),

  markRecentlyLoggedIn: () => {
    if (recentLoginTimer) {
      window.clearTimeout(recentLoginTimer)
    }

    set({ recentlyLoggedIn: true })

    if (typeof window !== 'undefined') {
      recentLoginTimer = window.setTimeout(() => {
        set({ recentlyLoggedIn: false })
        recentLoginTimer = null
      }, 2000)
    }
  },

  setSession: (user, options = {}) => {
    const shouldMarkRecent = options.markRecent !== false

    if (!user) {
      set({ user: null, hydrated: true, recentlyLoggedIn: false })
      return false
    }

    set({ user, hydrated: true })

    if (shouldMarkRecent) {
      get().markRecentlyLoggedIn()
    }

    return true
  },

  logout: () => {
    if (recentLoginTimer) {
      window.clearTimeout(recentLoginTimer)
      recentLoginTimer = null
    }

    set({ user: null, hydrated: true, recentlyLoggedIn: false })
  },

  isLoggedIn: () => !!get().user,
  role: () => get().user?.role ?? 'user',
  isAdmin: () => get().user?.role === 'admin',
  displayName: () => get().user?.name ?? '',
  avatarUrl: () => get().user?.avatar ?? null,
  isGoogleUser: () => !!get().user?.avatar,
}))
