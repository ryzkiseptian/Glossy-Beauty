// ============================================================
// FILE: vite.config.js (di root folder React project)
// REPLACE seluruh isi file ini
// ============================================================

import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
  ],

  server: {
    port: 5173,

    proxy: {
      // Semua request /api/... diteruskan ke Laravel
      '/api': {
        target:       'http://127.0.0.1:8000',
        changeOrigin: true,
        secure:       false,
      },
    },
  },
})