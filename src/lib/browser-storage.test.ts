import { afterEach, expect, it, vi } from 'vitest'
import type { RiceSession } from './models'
import { readStoredSession, writeStoredSession } from '../features/session/session'
import { readLocal, temporaryValue, writeLocal } from './browser-storage'
import { copyText } from './clipboard'

afterEach(() => vi.unstubAllGlobals())

const session = {
  token: 'test', user: { id: '1', handle: 'a', did: 'did:example:a' },
  pds: { did: 'did:example:a', handle: 'a', service: 'https://example.org', access_jwt: 'access', refresh_jwt: 'refresh' },
} as RiceSession

it('keeps blocked login scoped to one window and forgets credentials on sign-out', () => {
  const page = { get localStorage(): Storage { throw new DOMException('Denied', 'SecurityError') }, dispatchEvent: vi.fn() }
  vi.stubGlobal('window', page)
  writeStoredSession(session)
  expect(readStoredSession()).toEqual(session)
  vi.stubGlobal('window', new EventTarget())
  expect(readStoredSession()).toBeNull()
  vi.stubGlobal('window', page)
  writeStoredSession(null)
  expect(readStoredSession()).toBeNull()
  expect(page.dispatchEvent).toHaveBeenCalledTimes(2)
})

it('masks stale sessions on quota and deletion failure, then recovers persistent storage', () => {
  let value = 'old'
  const storage = {
    getItem: () => value,
    setItem: vi.fn((_key: string, next: string) => { value = next }),
    removeItem: () => { throw new Error('denied') },
  }
  storage.setItem.mockImplementationOnce(() => { throw new DOMException('full', 'QuotaExceededError') })
  vi.stubGlobal('window', { localStorage: storage })
  expect(writeLocal('login', 'new', true)).toBe(false)
  expect(readLocal('login')).toBe('new')
  expect(writeLocal('login', null, true)).toBe(false)
  expect(readLocal('login')).toBeNull()
  expect(writeLocal('login', 'next', true)).toBe(true)
  expect(temporaryValue('login')).toBe(false)
  expect(value).toBe('next')
})

it('detects WebViews that silently discard writes', () => {
  vi.stubGlobal('window', { localStorage: { getItem: () => null, setItem: vi.fn() } })
  expect(writeLocal('test', 'value')).toBe(false)
  expect(readLocal('test')).toBe('value')
})

it('never reports clipboard success for missing, blocked or rejected APIs', async () => {
  for (const browser of [
    {}, { get clipboard(): Clipboard { throw new Error('blocked') } },
    { clipboard: { writeText: () => Promise.reject(new DOMException('Denied', 'NotAllowedError')) } },
  ]) {
    vi.stubGlobal('navigator', browser)
    expect(await copyText('example')).toBe(false)
  }
})

it('writes directly inside the tap and only reports confirmed success', async () => {
  const writeText = vi.fn().mockResolvedValue(undefined)
  vi.stubGlobal('navigator', { clipboard: { writeText } })
  const pending = copyText('example')
  expect(writeText).toHaveBeenCalledWith('example')
  expect(await pending).toBe(true)
})
