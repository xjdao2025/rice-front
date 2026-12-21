import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { serveStatic } from 'srvx/static'
import server from '../dist/server/server.js'
import { compressPublicHtml, immutableAssets } from './assets.mjs'

const dir = fileURLToPath(new URL('../dist/client/', import.meta.url))
export default {
  ...server,
  middleware: [immutableAssets(join(dir, 'assets'), join(dir, '../server/compressed')), serveStatic({ dir }), compressPublicHtml, ...(server.middleware ?? [])],
}
