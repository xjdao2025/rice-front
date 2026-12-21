import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig, type Plugin } from 'vite'

// Astryx reads defaultMessage at runtime. Descriptions are translator notes.
function omitTranslationNotes(): Plugin {
  return {
    name: 'omit-astryx-translation-notes',
    apply: 'build',
    enforce: 'pre',
    transform(source, id) {
      if (!/\/@astryxdesign\/core\/locales\/(en|zh-CN)\.json$/.test(id)) return
      const catalog: Record<string, { description?: string }> = JSON.parse(source)
      for (const message of Object.values(catalog)) delete message.description
      return { code: JSON.stringify(catalog), map: null }
    },
  }
}

export default defineConfig({
  environments: {
    client: {
      build: {
        rollupOptions: {
          output: {
            experimentalMinChunkSize: 8_000,
            // Keep the optional QR decoder out of shared UI chunks.
            manualChunks(id) {
              if (/\/node_modules\/(react|react-dom|scheduler)\//.test(id)) return 'react-runtime'
              if (id.includes('/@astryxdesign/core/locales/')) return 'ui-locales'
              if (id.endsWith('/qr-scanner-worker.min.js')) return 'qr-scanner-worker'
            },
          },
        },
      },
    },
  },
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
  resolve: {
    alias: {
      '~': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  plugins: [omitTranslationNotes(), tanstackStart(), react()],
})
