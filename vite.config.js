import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    vue(),
    vueDevTools(),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    },
  },
  // Dev only: read live content from the real site, since the Netlify function doesn't run under Vite.
  server: {
    proxy: {
      '/api': {
        target: 'https://www.issuedfordestruction.com',
        changeOrigin: true,
        // Read only: a save from the local admin page must never reach the live site.
        bypass: (request) => (request.method === 'GET' ? undefined : false),
      },
    },
  },
})
