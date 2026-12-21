import { afterEach, expect, it, vi } from 'vitest'
import { shareRead } from './inflight'

afterEach(() => vi.unstubAllGlobals())
it('isolates sessions and forgets completed or failed reads', async () => {
  vi.stubGlobal('window', {})
  const load = vi.fn(async (key: string) => key)
  const read = shareRead(load)
  const first = read('alice')
  expect(read('alice')).toBe(first)
  expect(await read('bob')).toBe('bob')
  expect(await first).toBe('alice')
  load.mockRejectedValueOnce(new Error('offline'))
  await expect(read('alice')).rejects.toThrow('offline')
  expect(await read('alice')).toBe('alice')
  expect(load).toHaveBeenCalledTimes(4)
})
