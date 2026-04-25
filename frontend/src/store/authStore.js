import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

let recentLoginTimer = null

export const useAuthStore = create(
  persist(
    (set, get) => ({
      user: null,
      token: null,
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

      setAuth: (user, token) => {
        const safeToken = typeof token === 'string' ? token.trim() : ''

        if (!user || !safeToken) {
          set({ user: null, token: null, hydrated: true, recentlyLoggedIn: false })
          return false
        }

        set({ user, token: safeToken, hydrated: true })
        get().markRecentlyLoggedIn()
        return true
      },

      logout: () => {
        if (recentLoginTimer) {
          window.clearTimeout(recentLoginTimer)
          recentLoginTimer = null
        }

        set({ user: null, token: null, recentlyLoggedIn: false })
      },

      isLoggedIn: () => !!get().token,
      role: () => get().user?.role ?? 'user',
      isAdmin: () => get().user?.role === 'admin',

      displayName: () => get().user?.name ?? '',

      avatarUrl: () => get().user?.avatar ?? null,

      isGoogleUser: () => !!get().user?.avatar,

      getToken: () => get().token, // 🔥 penting
    }),
    {
      name: 'glossy-auth',
      storage: createJSONStorage(() => localStorage),
      merge: (persistedState, currentState) => {
        const persistedAuth = persistedState ?? {}

        return {
          ...currentState,
          user: currentState.user ?? persistedAuth.user ?? null,
          token: currentState.token ?? persistedAuth.token ?? null,
          hydrated: true,
          recentlyLoggedIn: currentState.recentlyLoggedIn ?? false,
        }
      },
      onRehydrateStorage: () => (state) => {
        state?.markHydrated?.()
      },
      partialize: (state) => ({
        user: state.user,
        token: state.token,
      }),
    }
  )
)
