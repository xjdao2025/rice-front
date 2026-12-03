import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import type { ThanksCard } from './data'

import { buildSummary, groupThanks, mergeThanks, mergeOrdered, relativeTime, splitEvidence, thanksStore, thanksText, THANKS_STORAGE_KEY, type LocalState } from './store'

const card = (id: string, extra: Partial<ThanksCard> = {}): ThanksCard => ({
  id, sample: false, group: '互助群', from: '阿麦', to: '小禾', helper_handle: 'amai.example',
  action: '借出微耕机', evidence: ['小禾: 谁家的微耕机能借我一天？', '阿麦: 明早给你送过去'], impact: null, state: 'pending', sent: false, ...extra,
})

const memory = () => {
  const data = new Map<string, string>()
  return { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => { data.set(key, value) }, removeItem: (key: string) => { data.delete(key) }, clear: () => data.clear(), get length() { return data.size } }
}
beforeEach(() => {
  vi.stubGlobal('localStorage', memory())
  thanksStore.resetLocal()
  thanksStore.setBase([card('a'), card('b'), card('c', { sample: true, state: 'confirmed' })])
})
afterEach(() => { vi.unstubAllGlobals() })

it('merges JSON cards with local overrides: confirmed, edited, deleted and created', () => {
  const local: LocalState = {
    a: { state: 'confirmed', action: '改过的说明' },
    b: { deleted: true },
    'local-1': { state: 'pending', action: '借了一根充电线', created: { from: '国仁乡建', to: '我', impact: null, sample: false, fromHelp: null, at: '2026-11-29T10:00:00+08:00' } },
  }
  const merged = mergeThanks([card('a'), card('b'), card('c')], local)
  expect(merged.map((item) => item.id)).toEqual(['local-1', 'a', 'c'])
  expect(merged[1]).toMatchObject({ state: 'confirmed', action: '改过的说明', sample: false })
  // 本地新建的卡排在最前，状态待确认，带自己的时间
  expect(merged[0]).toMatchObject({ from: '国仁乡建', to: '我', state: 'pending', created: true, deleted: false })
  expect(merged[0].at).toBe('2026-11-29T10:00:00+08:00')
  // 连已删的一起给，细条才能留在原位
  expect(mergeOrdered([card('a'), card('b'), card('c')], local).map((item) => [item.id, item.deleted])).toEqual([['local-1', false], ['a', false], ['b', true], ['c', false]])
})

it('keeps JSON state when the local entry is silent and stores only what differs', () => {
  const merged = mergeThanks([card('a')], {})
  expect(merged[0].state).toBe('pending')
  thanksStore.confirm('a')
  expect(JSON.parse(localStorage.getItem(THANKS_STORAGE_KEY)!)).toEqual({ a: { state: 'confirmed' } })
  expect(thanksStore.getSnapshot().cards.find((item) => item.id === 'a')?.state).toBe('confirmed')
})

it('counts merged cards for the home page: JSON + created − deleted, samples included', () => {
  expect(thanksStore.getSnapshot().cards).toHaveLength(3)
  thanksStore.remove('a')
  expect(thanksStore.getSnapshot().cards).toHaveLength(2)
  thanksStore.add({ from: '石头', to: '小满', action: '帮忙搬货', impact: null, sample: false, fromHelp: null })
  expect(thanksStore.getSnapshot().cards).toHaveLength(3)
  const created = thanksStore.getSnapshot().cards[0]
  expect(created).toMatchObject({ from: '石头', to: '小满', state: 'pending', created: true, sample: false })
  thanksStore.restore('a')
  expect(thanksStore.getSnapshot().cards).toHaveLength(4)
})

it('marks a card sent from the receipt page and edits / resolves handles for every card of the same nickname', () => {
  thanksStore.markSent('a')
  expect(thanksStore.getSnapshot().cards.find((item) => item.id === 'a')).toMatchObject({ sent: true, state: 'confirmed' })
  thanksStore.edit('a', '借出微耕机一天')
  expect(thanksStore.getSnapshot().cards.find((item) => item.id === 'a')?.action).toBe('借出微耕机一天')
  thanksStore.resolveHandle('阿麦', 'amai.example')
  const stored = JSON.parse(localStorage.getItem(THANKS_STORAGE_KEY)!) as LocalState
  expect(stored.a.handle).toBe('amai.example')
  expect(stored.b.handle).toBe('amai.example')
  expect(stored.c.handle).toBe('amai.example')
})

it('writes relative time, evidence splitting, thanks text and the weekly summary', () => {
  const now = new Date('2026-11-28T20:00:00+08:00')
  expect(relativeTime('2026-11-28T19:40:00+08:00', now)).toBe('刚才')
  expect(relativeTime('2026-11-28T09:02:00+08:00', now)).toBe('今天 09:02')
  expect(relativeTime('2026-11-27T09:02:00+08:00', now)).toBe('昨天')
  expect(relativeTime('2026-11-24T09:02:00+08:00', now)).toBe('4 天前')
  expect(relativeTime('2026-11-17T09:02:00+08:00', now)).toBe('11月17日')
  expect(splitEvidence('阿麦: 明早给你送过去')).toEqual({ who: '阿麦', text: '明早给你送过去' })
  expect(splitEvidence('没有冒号的原话')).toEqual({ who: '', text: '没有冒号的原话' })
  expect(thanksText(card('a'))).toBe('谢谢你，阿麦。借出微耕机。')
  const summary = buildSummary(thanksStore.getSnapshot().cards)
  expect(summary).toBe('这周确认的 1 张谢谢：\n· 阿麦 帮了 小禾：借出微耕机')
})

it('groups cards by date and group, with locally created cards under 今天', () => {
  thanksStore.add({ from: '石头', to: '我', action: '帮忙搬货', impact: null, sample: false, fromHelp: null })
  const groups = groupThanks(thanksStore.getSnapshot().cards)
  expect(groups.map((group) => [group.label, group.group, group.cards.length])).toEqual([['今天', '我记的', 1], ['11月24日', '互助群', 3]])
})
