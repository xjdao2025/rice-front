import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import {
  isMyStall, isStallDraftValid, MY_STALLS_KEY_PREFIX, MY_STALLS_MAX, myStallExchangeItem, myStallsKey,
  readMyStalls, writeMyStalls, type MyStall,
} from './my-stalls'

const stall = (id: string, extra: Partial<MyStall> = {}): MyStall => ({
  id, stall: '小禾的摊位', title: 'AI 帮你干活：写文案、做表格、修图', intro: '一小时手把手',
  price: 80, category: 'other', contact: '', createdAt: '2026-11-30T05:10:00.000Z', ...extra,
})

function memory() {
  const data = new Map<string, string>()
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { data.set(key, value) },
    removeItem: (key: string) => { data.delete(key) },
    clear: () => data.clear(),
    get length() { return data.size },
  }
}

beforeEach(() => { vi.stubGlobal('localStorage', memory()) })
afterEach(() => { vi.unstubAllGlobals() })

it('按 did 分键：换账号看不到别人的摊位', () => {
  expect(myStallsKey('did:plc:alice')).toBe(`${MY_STALLS_KEY_PREFIX}did:plc:alice`)
  writeMyStalls('did:plc:alice', [stall('s-1')])
  writeMyStalls('did:plc:bob', [stall('s-2', { title: '茶位一小时' })])
  expect(readMyStalls('did:plc:alice').map((item) => item.id)).toEqual(['s-1'])
  expect(readMyStalls('did:plc:bob').map((item) => item.title)).toEqual(['茶位一小时'])
})

it('读写往返保持原顺序（新摆的在最前）', () => {
  const list = [stall('s-2', { price: null }), stall('s-1')]
  expect(writeMyStalls('did:plc:alice', list)).toBe(true)
  expect(readMyStalls('did:plc:alice')).toEqual(list)
  // 面议存 null，读回来仍是 null（PriceTag 显示「价格面议」）
  expect(readMyStalls('did:plc:alice')[0].price).toBeNull()
})

it('读不出时当空数组：没存过、坏 JSON、不是数组、条目形状不对', () => {
  expect(readMyStalls('did:plc:none')).toEqual([])
  localStorage.setItem(myStallsKey('did:plc:bad'), '{')
  expect(readMyStalls('did:plc:bad')).toEqual([])
  localStorage.setItem(myStallsKey('did:plc:object'), JSON.stringify({ id: 's-1' }))
  expect(readMyStalls('did:plc:object')).toEqual([])
  // 数组里混进手改坏的一条：只丢坏的，好的照常显示
  localStorage.setItem(myStallsKey('did:plc:mixed'), JSON.stringify([stall('s-1'), { id: 's-bad' }, 'x', null, stall('s-2', { category: 'course' })]))
  expect(readMyStalls('did:plc:mixed').map((item) => item.id)).toEqual(['s-1', 's-2'])
})

it('写入最多 10 条：多出来的从尾部截掉', () => {
  const many = Array.from({ length: MY_STALLS_MAX + 2 }, (_, index) => stall(`s-${index}`))
  writeMyStalls('did:plc:alice', many)
  const stored = readMyStalls('did:plc:alice')
  expect(stored).toHaveLength(MY_STALLS_MAX)
  expect(stored[0].id).toBe('s-0')
  expect(stored[MY_STALLS_MAX - 1].id).toBe(`s-${MY_STALLS_MAX - 1}`)
})

it('localStorage 写不进去（无痕模式）返回 false，不抛错', () => {
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => { throw new Error('SecurityError') } })
  expect(writeMyStalls('did:plc:alice', [stall('s-1')])).toBe(false)
  expect(readMyStalls('did:plc:alice')).toEqual([])
})

it('表单校验：摊位名与「我能提供什么」必填，价格是 1–99999 的整数或面议', () => {
  expect(isStallDraftValid({ stall: '', title: '教你用 AI 写文案', price: 80 })).toBe(false)
  expect(isStallDraftValid({ stall: '   ', title: '教你用 AI 写文案', price: 80 })).toBe(false)
  expect(isStallDraftValid({ stall: '小禾的摊位', title: '', price: 80 })).toBe(false)
  expect(isStallDraftValid({ stall: '小禾的摊位', title: '   ', price: 80 })).toBe(false)
  // 面议：不需要数字
  expect(isStallDraftValid({ stall: '小禾的摊位', title: '教你用 AI 写文案', price: null })).toBe(true)
  expect(isStallDraftValid({ stall: '小禾的摊位', title: '教你用 AI 写文案', price: 1 })).toBe(true)
  expect(isStallDraftValid({ stall: '小禾的摊位', title: '教你用 AI 写文案', price: 99999 })).toBe(true)
  expect(isStallDraftValid({ stall: '小禾的摊位', title: '教你用 AI 写文案', price: 0 })).toBe(false)
  expect(isStallDraftValid({ stall: '小禾的摊位', title: '教你用 AI 写文案', price: 100000 })).toBe(false)
  expect(isStallDraftValid({ stall: '小禾的摊位', title: '教你用 AI 写文案', price: 1.5 })).toBe(false)
  expect(isStallDraftValid({ stall: '小禾的摊位', title: '教你用 AI 写文案', price: Number.NaN })).toBe(false)
})

it('变成摊位栏条目：带「我的」、meta 只有摊位名、介绍进 note、不可点', () => {
  const item = myStallExchangeItem(stall('s-1', { intro: '', price: null }))
  expect(item).toMatchObject({ id: 's-1', title: 'AI 帮你干活：写文案、做表格、修图', meta: '小禾的摊位', price: null, sample: false, target: null, mine: true, category: 'other' })
  expect(item.cover).toBe('')
  expect(item.note).toBe('')
})

it('isMyStall：认合法的摊位，拒绝缺字段 / 坏分类 / 字符串价格', () => {
  expect(isMyStall(stall('s-1764423000000'))).toBe(true)
  const example = { id: 's-1', stall: '小禾的摊位', title: 'AI 帮你干活', intro: '一小时手把手', price: 80, category: 'course', contact: '', createdAt: '2026-11-30T05:10:00.000Z' }
  expect(isMyStall(example)).toBe(true)
  expect(isMyStall({ ...example, title: undefined })).toBe(false)
  expect(isMyStall({ ...example, category: 'cooking' })).toBe(false)
  expect(isMyStall({ ...example, price: '80' })).toBe(false)
})
