import { expect, it } from 'vitest'

import { loadThanks } from '~/features/thanks/data'

import { loadDaily, loadDailyDates } from './data'

it('lists issues newest first and rejects malformed dates', () => {
  expect(loadDailyDates()).toEqual(['2026-11-27', '2026-10-31'])
  expect(loadDaily('2026-11-27')?.empty).toBe(false)
  expect(loadDaily('2026-10-31')?.empty).toBe(true)
  expect(loadDaily('2026-11-28')).toBeNull()
  expect(loadDaily('../x')).toBeNull()
})

it('sample issues only reference sample items, and thanks references point at existing thanks cards', () => {
  const cards = new Set(loadThanks().map((card) => card.id))
  for (const date of loadDailyDates()) {
    const day = loadDaily(date)!
    expect(day.sample).toBe(true)
    for (const segment of day.segments) for (const item of segment.items) {
      if (!item.ref) continue
      expect(item.ref.sample).toBe(true)
      if (item.ref.type === 'thanks') expect(cards.has(item.ref.id)).toBe(true)
    }
  }
})
