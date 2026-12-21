import { afterEach, expect, it, vi } from 'vitest'
import { csrfMiddleware } from './csrf'

afterEach(() => vi.unstubAllEnvs())

async function status(headers: Record<string, string>, host = 'example.org') {
  const run = csrfMiddleware.options.server!
  const result = await run({
    request: new Request(`http://${host}/_serverFn/login`, { method: 'POST', headers }),
    handlerType: 'serverFn',
    next: () => new Response(null, { status: 204 }),
  } as unknown as Parameters<typeof run>[0])
  return (result as unknown as Response).status
}

it('checks the public HTTPS origin for the requested host behind TLS termination', async () => {
  vi.stubEnv('PUBLIC_ORIGINS', 'https://example.org, https://www.example.org')
  expect(await status({ Origin: 'https://example.org' })).toBe(204)
  expect(await status({ Referer: 'https://www.example.org/login' }, 'www.example.org')).toBe(204)
  expect(await status({ 'Sec-Fetch-Site': 'same-origin' })).toBe(204)
  expect(await status({ 'Sec-Fetch-Site': 'cross-site', Origin: 'https://example.org' })).toBe(403)
  expect(await status({ Origin: 'https://www.example.org' })).toBe(403)
  expect(await status({ Origin: 'http://example.org' })).toBe(403)
  expect(await status({ Origin: 'https://other.org' }, 'other.org')).toBe(403)
  expect(await status({ Referer: 'https://example.org.evil.test/' })).toBe(403)
  expect(await status({ Origin: 'null', Referer: 'https://example.org/' })).toBe(403)
  expect(await status({})).toBe(403)
})

it('preserves direct local development and rejects empty configuration', async () => {
  vi.stubEnv('PUBLIC_ORIGINS', undefined)
  expect(await status({ Origin: 'http://localhost:19007' }, 'localhost:19007')).toBe(204)
  vi.stubEnv('PUBLIC_ORIGINS', '')
  expect(await status({ Origin: 'https://example.org' })).toBe(403)
})
