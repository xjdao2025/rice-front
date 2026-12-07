import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'

export default defineConfig({
  server: {
    proxy: {
      '/api/oauth/': process.env.XIANGJIAN_BACKEND_URL ?? 'http://localhost:19006',
      '/v1/posts': process.env.XIANGJIAN_BACKEND_URL ?? 'http://localhost:19006',
      '/auth/semi/': process.env.XIANGJIAN_BACKEND_URL ?? 'http://localhost:19006',
      '/api/attachments': process.env.XIANGJIAN_BACKEND_URL ?? 'http://localhost:19006',
      '/img/': process.env.XIANGJIAN_BACKEND_URL ?? 'http://localhost:19006',
      '/bsky/img/': process.env.XIANGJIAN_BACKEND_URL ?? 'http://localhost:19006',
    },
  },
  build: {
    cssCodeSplit: false,
  },
  resolve: {
    alias: {
      '~': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  plugins: [tanstackStart(), react()],
})
