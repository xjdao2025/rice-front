import { afterEach, expect, it, vi } from 'vitest'
import { fetchWithTimeout, readJson } from './http'
import { serverFunctionFetch } from './server-function-fetch'
import { requestIdFor } from './util'

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

function pendingFetch() {
  vi.stubGlobal('fetch', vi.fn((_: string, { signal }: RequestInit) =>
    new Promise<Response>((_, reject) => {
      signal!.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')))
    })))
}

it('aborts stalled requests without AbortSignal.timeout', async () => {
  vi.useFakeTimers()
  vi.stubGlobal('AbortSignal', {})
  pendingFetch()
  const result = fetchWithTimeout('/slow', undefined, 100, readJson)
  const check = expect(result).rejects.toThrow('请求超时')
  await vi.advanceTimersByTimeAsync(100)
  await check
})

it('propagates cancellation without any or throwIfAborted and removes timers and listeners', async () => {
  vi.useFakeTimers()
  vi.stubGlobal('AbortSignal', { timeout: AbortSignal.timeout })
  const caller = new AbortController()
  Object.defineProperty(caller.signal, 'throwIfAborted', { value: undefined })
  const remove = vi.spyOn(caller.signal, 'removeEventListener')
  pendingFetch()
  const result = fetchWithTimeout('/cancel', { signal: caller.signal }, 100, readJson)
  const reason = new Error('cancelled')
  caller.abort(reason)
  await expect(result).rejects.toBe(reason)
  expect(remove).toHaveBeenCalledWith('abort', expect.any(Function))
  expect(vi.getTimerCount()).toBe(0)
  await expect(fetchWithTimeout('/again', { signal: caller.signal }, 100, readJson)).rejects.toBe(reason)
  expect(fetch).toHaveBeenCalledTimes(1)
})

it('reads RPC results and login errors with legacy browser APIs', async () => {
  const ok = Response.json({ result: false })
  const denied = Response.json({ error: 'InvalidCredentials' }, { status: 401 })
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(ok))
  vi.stubGlobal('AbortSignal', {})
  vi.stubGlobal('crypto', { getRandomValues: crypto.getRandomValues.bind(crypto) })
  const ids = new Map<string, string>()
  const id = requestIdFor(ids, 'gift')
  expect(requestIdFor(ids, 'gift')).toBe(id)
  const original = Object.hasOwn
  try {
    Object.defineProperty(Object, 'hasOwn', { value: undefined })
    expect(await serverFunctionFetch('/_serverFn/test')).toBe(ok)
    await expect(readJson(denied)).rejects.toThrow('账号或密码错误')
  } finally {
    Object.defineProperty(Object, 'hasOwn', { value: original })
  }
})

it('installs the own-property check used by the RPC decoder only when missing', async () => {
  const original = Object.hasOwn
  vi.resetModules()
  try {
    Object.defineProperty(Object, 'hasOwn', { value: undefined })
    await import('./http')
    const record = Object.create({ inherited: 1 })
    record.hasOwnProperty = null
    expect(Object.hasOwn(record, 'hasOwnProperty')).toBe(true)
    expect(Object.hasOwn(record, 'inherited')).toBe(false)
    expect(Object.keys(Object)).not.toContain('hasOwn')
  } finally {
    Object.defineProperty(Object, 'hasOwn', { value: original })
  }
})
