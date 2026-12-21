import { expect, it, vi } from 'vitest'

import { RequestError } from './http'
import { requestIdFor, sendErrorMessage } from './util'

it('reuses the retry id whenever the same content comes back, so 10 → 20 → 10 cannot charge 10 twice', () => {
  const ids = new Map<string, string>()
  const ten = requestIdFor(ids, '10')
  const twenty = requestIdFor(ids, '20')
  expect(twenty).not.toBe(ten)
  expect(requestIdFor(ids, '10')).toBe(ten)
})

it('warns that a send may have gone through unless the server refused it', () => {
  expect(sendErrorMessage(new RequestError('稻米不足', 422, ''), 'x')).toBe('稻米不足')
  expect(sendErrorMessage(new Error('请求超时，请稍后重试。'), 'x')).toContain('可能已经送出')
  expect(sendErrorMessage(new RequestError('服务暂时不可用', 503, ''), 'x')).toContain('可能已经送出')
})

it('keeps a stable UUID v4 for retries without randomUUID', () => {
  vi.stubGlobal('crypto', { getRandomValues: crypto.getRandomValues.bind(crypto) })
  try {
    const ids = new Map<string, string>()
    const id = requestIdFor(ids, 'gift')
    expect(id).toMatch(/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/)
    expect(requestIdFor(ids, 'gift')).toBe(id)
    expect(requestIdFor(ids, 'other')).not.toBe(id)
  } finally {
    vi.unstubAllGlobals()
  }
})
