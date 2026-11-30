import { expect, it } from 'vitest'

import { amountText, latestDailyDate, neighborDates, parseDailyDate, refHeadline, shortDate, stampLabel, todayLabel } from './format'

it('parses YYYY-MM-DD into calendar parts and rejects malformed or unreal dates', () => {
  expect(parseDailyDate('2026-11-27')).toEqual({ year: 2026, month: 11, day: 27, weekday: '星期五', weekdayShort: '周五' })
  expect(parseDailyDate('2026-02-30')).toBeNull()
  expect(parseDailyDate('2026-1-7')).toBeNull()
  expect(parseDailyDate('abc')).toBeNull()
  expect(shortDate('2026-10-31')).toBe('10月31日')
  expect(shortDate('nope')).toBe('nope')
  expect(stampLabel('2026-11-27')).toBe('11月 周五')
  expect(todayLabel(new Date(2026, 10, 28))).toBe('11月28日 周六')
})

it('finds the previous and next issue even when the current date has no issue', () => {
  const dates = ['2026-10-31', '2026-11-27']
  expect(neighborDates(dates, '2026-11-27')).toEqual({ prev: '2026-10-31', next: null })
  expect(neighborDates(dates, '2026-10-31')).toEqual({ prev: null, next: '2026-11-27' })
  expect(neighborDates(dates, '2026-11-28')).toEqual({ prev: '2026-11-27', next: null })
  expect(neighborDates(['2026-11-27'], '2026-10-01')).toEqual({ prev: null, next: '2026-11-27' })
})

it('picks the latest non-empty issue, falling back to the newest date when all are empty', () => {
  expect(latestDailyDate([{ date: '2026-10-31', empty: true }, { date: '2026-11-27', empty: false }])).toBe('2026-11-27')
  expect(latestDailyDate([{ date: '2026-10-31', empty: true }, { date: '2026-11-28', empty: true }])).toBe('2026-11-28')
  expect(latestDailyDate([])).toBeNull()
})

it('writes the reference bar headlines (the grain amount is rendered separately as xj-grain-amount)', () => {
  expect(refHeadline('event')).toBe('活动 · 报名')
  expect(refHeadline('task', '人')).toBe('任务 · 奖励 /人')
  expect(refHeadline('task')).toBe('任务 · 奖励')
  expect(refHeadline('thanks', undefined, '借出微耕机')).toBe('谢谢卡 · 借出微耕机')
  expect(refHeadline('post')).toBe('帖子')
  expect(amountText(4000)).toBe('4,000')
})
