import { readFileSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { brotliCompressSync, gzipSync } from 'node:zlib'

const bundles = directory => readdirSync(directory).filter(name => /-[\w-]{8}\.(js|css)$/.test(name))

export function precompress(directory, output) {
  mkdirSync(output, { recursive: true })
  for (const name of bundles(directory)) {
    const bytes = readFileSync(join(directory, name))
    writeFileSync(join(output, name + '.br'), brotliCompressSync(bytes))
    writeFileSync(join(output, name + '.gz'), gzipSync(bytes, { level: 9 }))
  }
}

// Only generated bundles are immutable. No request path is used for disk access.
export function immutableAssets(directory, compressed) {
  const assets = new Map()
  for (const name of bundles(directory)) {
    assets.set('/assets/' + name, {
      identity: readFileSync(join(directory, name)),
      br: readFileSync(join(compressed, name + '.br')),
      gzip: readFileSync(join(compressed, name + '.gz')),
    })
  }
  return (request, next) => {
    const path = new URL(request.url).pathname
    const asset = assets.get(path)
    if (!asset || !['GET', 'HEAD'].includes(request.method)) return next()
    const accepted = (request.headers.get('accept-encoding') ?? '').toLowerCase()
      .split(',').map(item => item.trim()).filter(item => !/;\s*q=0(?:\.0*)?$/.test(item))
      .map(item => item.split(';')[0].trim())
    const encoding = accepted.includes('br') ? 'br' : accepted.includes('gzip') ? 'gzip' : 'identity'
    const bytes = asset[encoding]
    return new Response(request.method === 'HEAD' ? null : bytes, {
      headers: {
        'Content-Type': path.endsWith('.css') ? 'text/css' : 'text/javascript',
        'Content-Length': String(bytes.length),
        'Cache-Control': 'public, max-age=31536000, immutable',
        'Vary': 'Accept-Encoding',
        ...(encoding === 'identity' ? {} : { 'Content-Encoding': encoding }),
      },
    })
  }
}

// Public SSR documents grow with list size. Preserve streaming and never cache the HTML here.
export async function compressPublicHtml(request, next) {
  const response = await next()
  const pathname = new URL(request.url).pathname
  if (request.method !== 'GET' || !['/', '/alliance', '/alliance/nodes'].includes(pathname)
    || response.status !== 200 || !response.body || response.headers.has('content-encoding')
    || response.headers.has('set-cookie') || !response.headers.get('content-type')?.startsWith('text/html')) return response

  const headers = new Headers(response.headers)
  headers.append('Vary', 'Accept-Encoding')
  const gzip = request.headers.get('accept-encoding')?.split(',').some(item => item.trim().toLowerCase() === 'gzip')
  if (!gzip) return new Response(response.body, { headers })
  headers.delete('Content-Length')
  headers.set('Content-Encoding', 'gzip')
  return new Response(response.body.pipeThrough(new CompressionStream('gzip')), { headers })
}
