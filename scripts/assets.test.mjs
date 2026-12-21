import { expect, it } from 'vitest'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { brotliDecompressSync, gunzipSync } from 'node:zlib'
import { immutableAssets, precompress, compressPublicHtml } from './assets.mjs'

it('caches only hashed static bundles and negotiates compression', async () => {
  const root = mkdtempSync(join(tmpdir(), 'rice-assets-'))
  for (const file of ['app-aB_123-z.js', 'base.css', 'page-abcdefgh.html', 'app-12345678.css']) {
    writeFileSync(join(root, file), 'hello')
  }
  const output = join(root, 'compressed')
  precompress(root, output)
  const serve = immutableAssets(root, output)
  const request = (path, encoding = '', method = 'GET') => serve(
    new Request('https://example.test' + path, { method, headers: { 'Accept-Encoding': encoding } }),
    () => null,
  )
  const js = '/assets/app-aB_123-z.js'
  for (const path of ['/assets/base.css', '/assets/page-abcdefgh.html', '/assets/miss-abcdefgh.js', '/login', '/api/session']) {
    expect(request(path)).toBeNull()
  }
  expect(request(js, '', 'POST')).toBeNull()
  expect(request(js, '', 'HEAD').body).toBeNull()
  expect(request('/assets/app-12345678.css').headers.get('content-type')).toBe('text/css')
  expect(await request(js).text()).toBe('hello')
  for (const [accept, codec, decode] of [['gzip, br', 'br', brotliDecompressSync], ['br;q=0, gzip', 'gzip', gunzipSync]]) {
    const result = request(js, accept)
    expect(result.headers.get('cache-control')).toBe('public, max-age=31536000, immutable')
    expect(result.headers.get('content-encoding')).toBe(codec)
    expect(result.headers.get('vary')).toBe('Accept-Encoding')
    expect(decode(Buffer.from(await result.arrayBuffer())).toString()).toBe('hello')
  }
})

it('streams compressed public HTML only, preserving no-store and private responses', async () => {
  const html = () => new Response('public list', { headers: { 'Content-Type': 'text/html', 'Cache-Control': 'no-store' } })
  const load = (path, next = html) => compressPublicHtml(new Request('https://example.test' + path, { headers: { 'Accept-Encoding': 'gzip, br' } }), next)
  const page = await load('/alliance/nodes')
  expect(page.headers.get('cache-control')).toBe('no-store')
  expect(gunzipSync(Buffer.from(await page.arrayBuffer())).toString()).toBe('public list')
  for (const path of ['/me', '/api/wallet', '/login']) expect((await load(path)).headers.has('content-encoding')).toBe(false)
  const privateResponse = html()
  privateResponse.headers.set('Set-Cookie', 'example=1')
  expect(await load('/', () => privateResponse)).toBe(privateResponse)
})
