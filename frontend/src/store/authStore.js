// ============================================================
// FILE: src/store/authStore.js
// ============================================================
import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export const useAuthStore = create(
  persist(
    (set, get) => ({
      user:  null,
      token: null,

      setAuth: (user, token) => set({ user, token }),

      logout: () => {
        set({ user: null, token: null })
      },

      isLoggedIn: () => !!get().token,
    }),
    {
      name: 'glamora-auth', // key di localStorage
    }
  )
)
