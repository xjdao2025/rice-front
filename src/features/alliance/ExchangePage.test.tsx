import { isValidElement, type ReactElement, type ReactNode } from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

/** 组件直接按函数调用、检查元素树：项目测试不装 DOM 渲染器（同求助列表与感谢卡页测试）。 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type El = ReactElement<Record<string, any>>
type Hook = { deps?: readonly unknown[]; cleanup?: () => void }
const mock = vi.hoisted(() => ({
  hooks: [] as unknown[], index: 0, effects: [] as Array<() => void>,
  onTabChange: vi.fn(), onRetry: vi.fn(), toast: vi.fn(), onRegionChange: vi.fn(), session: null as unknown,
}))

vi.mock('react', async (original) => ({
  ...await original<typeof import('react')>(),
  useState: (initial: unknown) => {
    const index = mock.index++
    if (!(index in mock.hooks)) mock.hooks[index] = typeof initial === 'function' ? (initial as () => unknown)() : initial
    const hooks = mock.hooks
    return [hooks[index], (value: unknown) => { hooks[index] = typeof value === 'function' ? (value as (previous: unknown) => unknown)(hooks[index]) : value }]
  },
  useRef: (initial: unknown) => {
    const index = mock.index++
    if (!(index in mock.hooks)) mock.hooks[index] = { current: initial }
    return mock.hooks[index]
  },
  useEffect: (effect: () => void | (() => void), deps?: readonly unknown[]) => {
    const index = mock.index++
    const previous = mock.hooks[index] as Hook | undefined
    if (!previous || !deps || deps.some((value, i) => !Object.is(value, previous.deps?.[i]))) {
      mock.effects.push(() => { previous?.cleanup?.(); mock.hooks[index] = { deps, cleanup: effect() } as Hook })
    }
  },
}))
vi.mock('@tanstack/react-router', () => ({ Link: () => null }))
vi.mock('~/components/Toast', () => ({ useToast: () => ({ toast: mock.toast, toastNode: null }) }))
vi.mock('~/features/session/session', () => ({ useStoredSession: () => ({ session: mock.session }) }))
// 弹层里是 DOM 弹层，页面测试不展开：只看页面传给它的 props（同 ThanksPage 测试的 ThanksSheets）
vi.mock('./MyStallSheet', () => ({ MyStallSheet: (props: unknown) => { void props; return null } }))

import { PriceTag } from '~/components/PriceTag'
import { SampleTag } from '~/components/SampleTag'
import type { Vendor } from '~/features/market/vendors'
import type { RiceEvent } from '~/features/events/api'
import type { RiceTask } from '~/features/tasks/types'
import type { PostView, RiceSession } from '~/lib/models'
import {
  buildExchangeSummary, cutExchangeName, eventExchangeItem, ExchangeEntryView, ExchangePage, firstExchangeTabWithItems, GrainAmountInline, isActiveVendor,
  isExchangeEvent, isExchangeTask, parseExchangePrice, productExchangeItem, productTitle, sortExchangeItems, taskExchangeItem,
  TradeCard, vendorExchangeItem, type ExchangeData, type ExchangeItem, type ExchangeTab,
} from './ExchangePage'
import { MyStallCard } from './MyStallCard'
import { MyStallSheet } from './MyStallSheet'
import { myStallsKey, readMyStalls, type MyStall, type MyStallDraft } from './my-stalls'
import { NodeCard } from '~/features/market/NodeCard'

function elements(node: ReactNode): El[] {
  if (Array.isArray(node)) return node.flatMap(elements)
  if (!isValidElement<Record<string, unknown>>(node)) return []
  return [node, ...elements(node.props.children as ReactNode)]
}
const textOf = (node: ReactNode): string => typeof node === 'string' || typeof node === 'number'
  ? String(node)
  : Array.isArray(node)
    ? node.map(textOf).join('')
    : isValidElement<Record<string, any>>(node) ? textOf(node.props.children as ReactNode) : ''

const item = (overrides: Partial<ExchangeItem> & { id: string }): ExchangeItem => ({
  title: '面饼换稻米', meta: '广州国仁绿洲农场 · 11月28日 · 云南大理', price: 100, cover: '', note: '', sample: false,
  target: { kind: 'event', id: overrides.id }, ...overrides,
})
const data = (overrides: Partial<ExchangeData> = {}): ExchangeData => ({
  events: { items: [item({ id: 'e1' })], error: '' },
  goods: { items: [], error: '' },
  tasks: { items: [], error: '' },
  stalls: { items: [], error: '' },
  ...overrides,
})
/** 只用到 did；其余字段给个合理的账号形状。 */
const session = { token: 'rice-token', user: { id: 'u1', did: 'did:plc:xiaohe', handle: 'xiaohe.example', nickname: '示例用户' }, pds: { did: 'did:plc:xiaohe' } } as unknown as RiceSession
const myStall = (id: string, title = 'AI 帮你干活：写文案、做表格、修图', price: number | null = 80): MyStall => ({
  id, stall: '小禾的摊位', title, intro: '', price, category: 'other', contact: '', createdAt: '2026-11-30T05:10:00.000Z',
})
const sampleStall = () => item({ id: 's1', title: '茶位一小时', meta: '丹心向阳 · 市集 C1', price: 50, note: '自带瓶子来装', sample: true, target: null })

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
let storage: ReturnType<typeof memory>
const seedStalls = (list: MyStall[]) => storage.setItem(myStallsKey('did:plc:xiaohe'), JSON.stringify(list))
/** 跑一遍挂载时登记的 useEffect（useMyStalls 在 effect 里读 localStorage）。 */
const flush = () => { mock.effects.splice(0).forEach((effect) => effect()) }

function renderPage(tab: ExchangeTab = 'events', pageData: ExchangeData = data(), keep = false, region = '') {
  if (!keep) { mock.hooks = []; mock.index = 0; mock.effects = [] }
  mock.index = 0
  const tree = ExchangePage({ data: pageData, tab, region, onTabChange: mock.onTabChange, onRegionChange: mock.onRegionChange, onRetry: mock.onRetry })
  return { tree, all: elements(tree), text: textOf(tree) }
}
/** 摊位栏：先渲染一次→跑 effect 读 localStorage→同一实例重渲染，拿到并入后的列表。 */
function renderStalls(pageData: ExchangeData = data({ stalls: { items: [sampleStall()], error: '' } }), keep = false) {
  const first = renderPage('stalls', pageData, keep)
  flush()
  return renderPage('stalls', pageData, true)
}
const chips = (all: El[]) => all.filter((node) => node.type === 'button' && String(node.props.className).includes('xj-chip'))
const chipFor = (all: El[], label: string) => chips(all).find((node) => textOf(node).startsWith(label))!
const emptyStateIn = (all: El[]) => all.find((node) => typeof node.props.title === 'string' && 'actions' in node.props)
const priceTags = (all: El[]) => all.filter((node) => node.type === PriceTag)
const listOf = (all: El[]) => all.find((node) => String(node.props.className).includes('xj-exchange-list'))!

/** 页面里的卡是组件元素，按 props 调用一次拿到卡内结构（同求助卡测试的 renderCard）。 */
const cards = (all: El[]) => all.filter((node) => node.type === TradeCard)
const mineCards = (all: El[]) => all.filter((node) => node.type === MyStallCard)
function expandCard(card: El) {
  const tree = TradeCard(card.props as Parameters<typeof TradeCard>[0])
  return { tree, all: elements(tree), text: textOf(tree) }
}
function expandMineCard(card: El) {
  const tree = MyStallCard(card.props as Parameters<typeof MyStallCard>[0])
  return { tree, all: elements(tree), text: textOf(tree) }
}
const cardLinks = (all: El[]) => all.filter((node) => typeof node.props.to === 'string')

beforeEach(() => {
  mock.hooks = []; mock.index = 0; mock.effects = []
  mock.onTabChange.mockReset(); mock.onRetry.mockReset(); mock.toast.mockReset(); mock.onRegionChange.mockReset()
  mock.session = session
  storage = memory()
  vi.stubGlobal('localStorage', storage)
  vi.stubGlobal('window', { setTimeout: () => 1, clearTimeout: () => undefined, matchMedia: () => ({ matches: false }) })
})
afterEach(() => { vi.unstubAllGlobals() })

it('五栏胶囊按节点 / 活动 / 商品 / 任务 / 摊位排列，并带各栏条数', () => {
  const { all } = renderPage('events', data({
    events: { items: [item({ id: 'e1' }), item({ id: 'e2' })], error: '' },
    goods: { items: [item({ id: 'g1', target: { kind: 'post', id: 'at://g1' } })], error: '' },
    stalls: { items: [item({ id: 's1', sample: true, target: null })], error: '' },
  }))
  expect(chips(all).map((node) => textOf(node))).toEqual(['节点29', '活动2', '商品1', '任务0', '摊位1'])
  expect(chipFor(all, '活动').props['aria-pressed']).toBe(true)
  expect(chipFor(all, '商品').props['aria-pressed']).toBe(false)
  // 某栏 0 条：数字写 0，不置灰
  expect(chipFor(all, '任务').props.disabled).toBeUndefined()
})

it('点胶囊切栏：回调带上新栏；新列表从胶囊所在方向进来 8px，首次进入只淡入', () => {
  const first = renderPage('events')
  chipFor(first.all, '商品').props.onClick()
  expect(mock.onTabChange).toHaveBeenCalledWith('goods')

  // 保持 hooks 状态重渲染（真实浏览器里地址变化后组件不卸载）
  const second = renderPage('goods', data({ goods: { items: [item({ id: 'g1', target: { kind: 'post', id: 'at://g1' } })], error: '' } }), true)
  expect(listOf(second.all).props['data-dir']).toBe('right')

  chipFor(second.all, '活动').props.onClick()
  const third = renderPage('events', data(), true)
  expect(listOf(third.all).props['data-dir']).toBe('left')
  expect(mock.onTabChange).toHaveBeenLastCalledWith('events')

  // 首次进入没有方向，只有淡入
  expect(listOf(renderPage('events').all).props['data-dir']).toBeUndefined()
})

it('活动卡：封面、标题、meta、价格签和站内「去报名」目标', () => {
  const { all } = renderPage('events', data({
    events: { items: [item({ id: 'e1', title: '云南第九届永续大会', price: 4000, cover: '/api/attachments/a1', meta: '云南云丰耕乡 · 11月27日 · 云南大理' })], error: '' },
  }))
  expect(cards(all)).toHaveLength(1)
  const card = expandCard(cards(all)[0])
  expect(card.text).toContain('云南第九届永续大会')
  expect(card.text).toContain('云南云丰耕乡 · 11月27日 · 云南大理')
  expect(priceTags(card.all)[0].props.amount).toBe(4000)
  expect(card.all.some((node) => node.type === 'img' && node.props.src === '/api/attachments/a1')).toBe(true)
  const target = cardLinks(card.all).find((node) => node.props.className.includes('xj-exchange-trade'))!
  expect(target.props.to).toBe('/events/$eventId')
  expect(target.props.params).toEqual({ eventId: 'e1' })
  expect(card.text).toContain('去报名')
})

it('商品卡：去换跳到帖子详情；解析不出价格显示「价格面议」并排在最后', () => {
  const priced = item({ id: 'g1', title: '《糙米布衣野花》', price: 390, target: { kind: 'post', id: 'at://did:plc:x/app.bsky.feed.post/abc' } })
  const plain = item({ id: 'g2', title: '生态稻鸭', price: null, target: { kind: 'post', id: 'at://did:plc:x/app.bsky.feed.post/def' } })
  const sorted = sortExchangeItems([plain, priced])
  expect(sorted.map((entry) => entry.price)).toEqual([390, null])

  const { all } = renderPage('goods', data({ goods: { items: sorted, error: '' } }))
  const expanded = cards(all).map(expandCard)
  expect(expanded.map((card) => priceTags(card.all)[0].props.amount)).toEqual([390, null])
  expect(expanded.flatMap((card) => cardLinks(card.all)).map((node) => node.props.to)).toEqual(['/posts', '/posts'])
  expect(expanded[1].all.find((node) => node.props.to === '/posts')!.props.search).toEqual({ uri: plain.target!.id })
  expect(textOf(PriceTag({ amount: null }))).toBe('价格面议')
  expect(expanded[0].text).toContain('去换')
})

it('任务栏：用「得 N」+ 稻米数额，不用价格签；去做到任务详情', () => {
  const task = item({ id: 't1', title: '摊主注册并接受稻米兑换产品活动', price: 200, target: { kind: 'task', id: 't1' } })
  const { all } = renderPage('tasks', data({ tasks: { items: [task], error: '' } }))
  const card = expandCard(cards(all)[0])
  expect(priceTags(card.all)).toHaveLength(0)
  const amounts = card.all.filter((node) => node.type === GrainAmountInline)
  expect(amounts).toHaveLength(1)
  expect(amounts[0].props.value).toBe(200)
  expect(textOf(GrainAmountInline({ value: amounts[0].props.value }))).toBe('200')
  expect(card.text).toContain('得 ')
  expect(card.text).toContain('去做')
  const target = cardLinks(card.all).find((node) => node.props.className.includes('xj-exchange-trade'))!
  expect(target.props.to).toBe('/tasks/$taskId')
  expect(target.props.params).toEqual({ taskId: 't1' })
})

it('摊位栏：栏顶提示 + 每张卡带「示例」；点击只弹 toast、不跳转', () => {
  const stall = item({ id: 's1', title: '茶位一小时', meta: '丹心向阳 · 市集 C1', price: 50, note: '自带瓶子来装', sample: true, target: null })
  const { all, text } = renderPage('stalls', data({ stalls: { items: [stall], error: '' } }))
  expect(text).toContain('摊位由节点和大家自己填，以现场为准。')
  const card = expandCard(cards(all)[0])
  expect(card.all.filter((node) => node.type === SampleTag)).toHaveLength(1)
  expect(card.text).toContain('自带瓶子来装')
  expect(cardLinks(card.all)).toHaveLength(0)
  const button = card.all.find((node) => node.type === 'button' && node.props.className.includes('xj-exchange-trade'))!
  button.props.onClick()
  expect(mock.toast).toHaveBeenCalledWith('这是示例，不会真的转出')
})

it('sample:true 渲染「示例」，sample:false 不渲染', () => {
  const stalls = renderPage('stalls', data({
    stalls: { items: [item({ id: 's1', sample: true, target: null }), item({ id: 's2', sample: false, target: { kind: 'send', id: 'a.web5.xjdao.xyz' } })], error: '' },
  }))
  expect(expandCard(cards(stalls.all)[0]).all.filter((node) => node.type === SampleTag)).toHaveLength(1)
  expect(expandCard(cards(stalls.all)[1]).all.filter((node) => node.type === SampleTag)).toHaveLength(0)
  expect(cards(renderPage('events').all).flatMap((card) => expandCard(card).all).filter((node) => node.type === SampleTag)).toHaveLength(0)
})

it('空状态：这一栏暂时没有 + 副句 + 「看看别的」切到下一个有内容的栏', () => {
  const pageData = data({ events: { items: [], error: '' }, goods: { items: [item({ id: 'g1', target: { kind: 'post', id: 'at://g1' } })], error: '' } })
  const { all } = renderPage('events', pageData)
  const empty = emptyStateIn(all)!
  expect(empty.props.title).toBe('这一栏暂时没有')
  expect(empty.props.description).toBe('节点办活动时会出现在这里')
  const button = elements(empty.props.actions as ReactNode).find((node) => node.type === 'button')!
  expect(textOf(button)).toBe('看看别的')
  button.props.onClick()
  expect(mock.onTabChange).toHaveBeenCalledWith('goods')
})

it('空状态：四栏全空时不放「看看别的」', () => {
  const { all } = renderPage('events', data({ events: { items: [], error: '' } }))
  expect(emptyStateIn(all)?.props.actions).toBeUndefined()
})

it('出错状态：只影响本栏，胶囊条数空着，点「重试」回到 loader', () => {
  const { all } = renderPage('events', data({
    events: { items: [], error: '请求超时' },
    stalls: { items: [item({ id: 's1', sample: true, target: null })], error: '' },
  }))
  const empty = emptyStateIn(all)!
  expect(empty.props.title).toBe('没加载出来')
  expect(empty.props.description).toBe('网络不太好，再试一次')
  const retry = elements(empty.props.actions as ReactNode).find((node) => node.type === 'button')!
  expect(textOf(retry)).toBe('重试')
  retry.props.onClick()
  expect(mock.onRetry).toHaveBeenCalledTimes(1)
  // 出错栏的条数位置空着，其余栏照常
  expect(chips(all).map((node) => textOf(node))).toEqual(['节点29', '活动', '商品0', '任务0', '摊位1'])
})

it('默认栏兜底：按活动 → 商品 → 任务 → 摊位取第一个有内容的栏，四栏全空返回 null 仍显示活动', () => {
  const tabs = (filled: ExchangeTab[]): ExchangeData => ({
    events: { items: filled.includes('events') ? [item({ id: 'e1' })] : [], error: '' },
    goods: { items: filled.includes('goods') ? [item({ id: 'g1', target: { kind: 'post', id: 'at://g1' } })] : [], error: '' },
    tasks: { items: filled.includes('tasks') ? [item({ id: 't1', target: { kind: 'task', id: 't1' } })] : [], error: '' },
    stalls: { items: filled.includes('stalls') ? [item({ id: 's1', sample: true, target: null })] : [], error: '' },
  })
  // 活动有内容
  expect(firstExchangeTabWithItems(tabs(['events', 'goods']))).toBe('events')
  // 活动空、商品有内容
  expect(firstExchangeTabWithItems(tabs(['goods', 'tasks']))).toBe('goods')
  // 活动商品都空、任务有内容
  expect(firstExchangeTabWithItems(tabs(['tasks', 'stalls']))).toBe('tasks')
  // 只剩摊位也照顺序兜底
  expect(firstExchangeTabWithItems(tabs(['stalls']))).toBe('stalls')
  // 四栏全空：兜底返回 null，页面仍停在活动栏
  const allEmpty = tabs([])
  expect(firstExchangeTabWithItems(allEmpty)).toBeNull()
  expect(chipFor(renderPage('events', allEmpty).all, '活动').props['aria-pressed']).toBe(true)
})

it('节点栏：默认 29 张，地区胶囊过滤；没有节点的地区显示「这个地区还没有节点」', () => {
  const all = renderPage('nodes').all
  const nodeCards = all.filter((node) => node.type === NodeCard)
  expect(nodeCards).toHaveLength(29)
  // 「全部」胶囊选中
  expect(chipFor(all, '全部').props['aria-pressed']).toBe(true)

  // 点「福建」→ 回调带上省名；region=福建 只剩 7 张
  chipFor(all, '福建').props.onClick()
  expect(mock.onRegionChange).toHaveBeenCalledWith('福建')
  expect(renderPage('nodes', data(), false, '福建').all.filter((node) => node.type === NodeCard)).toHaveLength(7)

  // 「全国·线上」= multi，5 张
  expect(renderPage('nodes', data(), false, 'multi').all.filter((node) => node.type === NodeCard)).toHaveLength(5)

  // 没有节点的地区：空状态 + 「看全部地区」清空 region
  const empty = renderPage('nodes', data(), false, '西藏').all
  const emptyState = emptyStateIn(empty)!
  expect(emptyState.props.title).toBe('这个地区还没有节点')
  const button = elements(emptyState.props.actions as ReactNode).find((node) => node.type === 'button')!
  expect(textOf(button)).toBe('看全部地区')
  button.props.onClick()
  expect(mock.onRegionChange).toHaveBeenCalledWith('')
})

it('入口卡：摆出最便宜的三样、总数和「最少 N 稻米起」，整卡链到兑换页', () => {
  const tree = ExchangeEntryView({ summary: { pile: [{ name: '乡建DAO …', price: 5 }, { name: '茶位一小时', price: 50 }, { name: '国民下饭菜…', price: 50 }], total: 15, cheapest: 5 } })
  const all = elements(tree)
  const text = textOf(tree)
  expect(text).toContain('乡建市集')
  expect(text).toContain('15 样')
  expect(text).toContain('最少 5 稻米起，活动、商品、摊位都有')
  expect(all.filter((node) => node.type === PriceTag).map((node) => node.props.size)).toEqual(['sm', 'sm', 'sm'])
  expect(all.find((node) => node.props.to === '/alliance/exchange')).toBeTruthy()
})

it('入口卡：数据没到写「按地区找节点、买东西、订体验」，全空写「节点正在上架」', () => {
  const hint = (summary: Parameters<typeof ExchangeEntryView>[0]['summary']) => textOf(ExchangeEntryView({ summary }))
  expect(hint(null)).toContain('按地区找节点、买东西、订体验')
  expect(hint({ pile: [], total: 0, cheapest: null })).toContain('节点正在上架，过几天再来看看')
  // 四栏有条目但都没标价：也退回「按地区找节点、买东西、订体验」
  expect(hint({ pile: [], total: 3, cheapest: null })).toContain('按地区找节点、买东西、订体验')
})

it('parseExchangePrice：解析「参考稻米：N」与「N 稻米」，含糊就返回 null', () => {
  expect(parseExchangePrice('有机花生油 参考稻米：650 一升')).toBe(650)
  expect(parseExchangePrice('《糙米布衣野花》78元，390稻米')).toBe(390)
  expect(parseExchangePrice('大米两斤装 150 个乡建稻米')).toBe(150)
  expect(parseExchangePrice('生态稻鸭，面议')).toBeNull()
  expect(parseExchangePrice('100 稻米 加 200 稻米')).toBeNull()
  expect(parseExchangePrice(null)).toBeNull()
})

it('线上筛选规则：活动收费且报名中 / 已开始，任务只取 open，摊位只取 active', () => {
  expect(isExchangeEvent({ fee_amount: 100, status: 'open' })).toBe(true)
  expect(isExchangeEvent({ fee_amount: 100, status: 'in_progress' })).toBe(true)
  expect(isExchangeEvent({ fee_amount: 100, status: 'cancelled' })).toBe(false)
  expect(isExchangeEvent({ fee_amount: 0, status: 'open' })).toBe(false)
  expect(isExchangeTask({ status: 'open' })).toBe(true)
  expect(isExchangeTask({ status: 'completed' })).toBe(false)
  expect(isActiveVendor({ active: true })).toBe(true)
  expect(isActiveVendor({ active: false })).toBe(false)
})

it('映射：活动 / 任务 / 商品 / 摊位的标题、meta、价格与站内目标', () => {
  const event = eventExchangeItem({
    id: '3mxxknqqt7ox3', title: '云南第九届永续大会', fee_amount: 4000, status: 'in_progress', location: '云南大理素方舟未来空间',
    starts_at: '2026-11-27T04:00:00.000000Z', node: { id: 'n1', name: '云南云丰耕乡' }, attachments: [{ id: 'a1', url: '/api/attachments/a1', filename: '封面.png', content_type: 'image/png' }],
  } as unknown as RiceEvent)
  expect(event).toMatchObject({ title: '云南第九届永续大会', meta: '云南云丰耕乡 · 11月27日 · 云南大理素方舟未来空间', price: 4000, cover: '/api/attachments/a1', sample: false })
  expect(event.target).toEqual({ kind: 'event', id: '3mxxknqqt7ox3' })

  const task = taskExchangeItem({
    id: 't1', title: '摊主注册并接受稻米兑换产品活动', reward_amount: 200, status: 'open', capacity: 74,
    application_deadline: '2026-11-29T14:00:00.000000Z', node: { id: 'n1', name: '云丰耕乡合作社' }, attachments: [],
  } as unknown as RiceTask)
  expect(task.meta).toBe('云丰耕乡合作社 · 招 74 人 · 11月29日截止')
  expect(task.target).toEqual({ kind: 'task', id: 't1' })

  const post = productExchangeItem({
    uri: 'at://did:plc:x/app.bsky.feed.post/abc', author: { did: 'did:plc:x', handle: 'yunnanyfgx.web5.xjdao.xyz', displayName: '云南云丰耕乡' },
    record: { text: '《糙米布衣野花》78元，390稻米\n#商品', createdAt: '2026-11-28T10:00:00.000Z' }, images: [{ src: '/bsky/img/x', alt: '' }],
  } as unknown as PostView)
  expect(post.title).toBe('《糙米布衣野花》78元，390稻米')
  expect(post.meta).toBe('云南云丰耕乡 · 广场商品帖')
  expect(post.price).toBe(390)
  expect(post.cover).toBe('/bsky/img/x')
  expect(post.target).toEqual({ kind: 'post', id: 'at://did:plc:x/app.bsky.feed.post/abc' })
  expect(productTitle('#商品\n第二行才是标题')).toBe('第二行才是标题')

  const vendor = vendorExchangeItem({
    name: '丹心向阳', handle: 'danxinxiangyang.web5.xjdao.xyz', item: '茶位一小时', price: 50, spot: '市集 C1', note: '自带瓶子来装', active: true, sample: true,
  } as Vendor)
  expect(vendor).toMatchObject({ title: '茶位一小时', meta: '丹心向阳 · 市集 C1', note: '自带瓶子来装', sample: true, target: null })
})

it('入口卡摘要：总数 = 四栏条数之和，签堆只从活动 / 商品 / 摊位里取最便宜的四样，示例垫底，名字超 6 字截断', () => {
  const pageData = data({
    events: { items: [item({ id: 'e1', title: '乡建DAO App线上发布会', price: 5 }), item({ id: 'e2', price: 4000 })], error: '' },
    goods: { items: [item({ id: 'g1', title: '国民下饭菜「生态榨菜丝」', price: 50, target: { kind: 'post', id: 'at://g1' } }), item({ id: 'g2', price: null, target: { kind: 'post', id: 'at://g2' } })], error: '' },
    tasks: { items: [item({ id: 't1', price: 1, target: { kind: 'task', id: 't1' } })], error: '' },
    stalls: { items: [item({ id: 's1', title: '茶位一小时', price: 50, sample: true, target: null })], error: '' },
  })
  const summary = buildExchangeSummary(pageData)
  expect(summary.total).toBe(6)
  expect(summary.cheapest).toBe(5)
  // 任务的 1 不算（任务是挣稻米），面议排最后不占签堆；示例摊位比真实条目便宜也垫在真实条目之后
  expect(summary.pile.map((entry) => entry.price)).toEqual([5, 50, 4000, 50])
  expect(summary.pile.map((entry) => entry.name)).toEqual(['乡建DAO …', '国民下饭菜「…', '面饼换稻米', '茶位一小时'])
  expect(cutExchangeName('一二三四五六')).toBe('一二三四五六')
  expect(cutExchangeName('一二三四五六七')).toBe('一二三四五六…')
})

it('入口卡签堆：真实条目排在示例前面，示例再便宜也不抢先', () => {
  const pageData = data({
    events: { items: [item({ id: 'e1', title: '秋收田间课', price: 480 })], error: '' },
    stalls: { items: [item({ id: 's1', title: '茶位一小时', price: 1, sample: true, target: null })], error: '' },
  })
  const summary = buildExchangeSummary(pageData)
  expect(summary.pile.map((entry) => entry.name)).toEqual(['秋收田间课', '茶位一小时'])
  // 签堆真实在前，但「最少 N 稻米起」照全体最小价，不说错文案
  expect(summary.cheapest).toBe(1)
})

// ---------- 布置我的摊位 ----------

it('摊位栏未登录：按钮是「登录后布置摊位」，登录后回到摊位栏；浏览器里存了也不显示我的卡', () => {
  mock.session = null
  seedStalls([myStall('s-1')])
  const { all, text } = renderStalls()
  const login = all.find((node) => node.props.to === '/login')!
  expect(textOf(login)).toBe('登录后布置摊位')
  expect(login.props.search).toEqual({ returnTo: '/alliance/exchange?tab=stalls' })
  expect(String(login.props.className)).toContain('xj-btn--secondary')
  // 顶部按钮 + 提示条；示例照常，自己的不显示
  expect(text).toContain('摊位由节点和大家自己填，以现场为准。')
  expect(mineCards(all)).toHaveLength(0)
  expect(cards(all)).toHaveLength(1)
  expect(textOf(chipFor(all, '摊位'))).toBe('摊位1')
})

it('摊位栏已登录：我的摊位按摆放时间倒序排最前，带「我的」+ 价格签 + 撤下，没有「去换」', () => {
  seedStalls([myStall('s-2', '定做一段农产品小动画', null), myStall('s-1')])
  const { all } = renderStalls()
  // 条数 = 示例 1 + 我的 2
  expect(textOf(chipFor(all, '摊位'))).toBe('摊位3')
  expect(mineCards(all).map((node) => node.props.item.id)).toEqual(['s-2', 's-1'])
  expect(all.filter((node) => node.type === MyStallCard || node.type === TradeCard)
    .map((node) => node.type === MyStallCard ? node.props.item.id : 'sample')).toEqual(['s-2', 's-1', 'sample'])

  const open = all.find((node) => node.type === 'button' && String(node.props.className).includes('xj-stall-open'))!
  expect(textOf(open)).toBe('布置我的摊位')
  expect(open.props.disabled).toBe(false)
  expect(String(open.props.className)).toContain('xj-btn--primary')

  const card = expandMineCard(mineCards(all)[0])
  expect(card.text).toContain('定做一段农产品小动画')
  expect(card.text).toContain('我的')
  expect(card.text).toContain('小禾的摊位')
  expect(card.text).not.toContain('其他')
  // 面议：价格签拿到 null（PriceTag 显示「价格面议」）
  expect(priceTags(card.all)).toHaveLength(1)
  expect(priceTags(card.all)[0].props.amount).toBeNull()
  expect(card.text).toContain('撤下')
  expect(card.text).not.toContain('去换')
  expect(cardLinks(card.all)).toHaveLength(0)
  // 整卡不可点（不是 button / 链接），左侧竖条用 data-confirmed；没刚摆上时不带 data-placed
  expect(card.tree.type).toBe('div')
  expect(card.tree.props['data-confirmed']).toBe('true')
  expect(card.tree.props['data-placed']).toBeUndefined()
})

it('撤下：不用 confirm，点了直接删、toast，胶囊数字跟着减', () => {
  seedStalls([myStall('s-1')])
  const pageData = data({ stalls: { items: [sampleStall()], error: '' } })
  const { all } = renderStalls(pageData)
  const card = expandMineCard(mineCards(all)[0])
  const button = card.all.find((node) => node.type === 'button' && String(node.props.className).includes('xj-btn--text'))!
  button.props.onClick()
  expect(mock.toast).toHaveBeenCalledWith('已撤下，可以重新布置')
  expect(readMyStalls('did:plc:xiaohe')).toEqual([])
  const next = renderPage('stalls', pageData, true)
  expect(mineCards(next.all)).toHaveLength(0)
  expect(textOf(chipFor(next.all, '摊位'))).toBe('摊位1')
  expect(next.all.filter((node) => node.type === MyStallCard || node.type === TradeCard)).toHaveLength(1)
})

it('摆满 10 个：按钮变灰，下面写「最多摆 10 个摊位，撤下一个再摆」', () => {
  seedStalls(Array.from({ length: 10 }, (_, index) => myStall(`s-${index}`)))
  const { all } = renderStalls()
  const open = all.find((node) => node.type === 'button' && String(node.props.className).includes('xj-stall-open'))!
  expect(open.props.disabled).toBe(true)
  const note = all.find((node) => String(node.props.className).includes('xj-stall-full-note'))!
  expect(textOf(note)).toBe('最多摆 10 个摊位，撤下一个再摆')
  expect(mineCards(all)).toHaveLength(10)
})

it('摆上摊位：写不进去时弹错误 toast、弹层不关；写成功后关弹层、新卡带 data-placed', () => {
  const pageData = data({ stalls: { items: [sampleStall()], error: '' } })
  const { all } = renderStalls(pageData)
  all.find((node) => node.type === 'button' && String(node.props.className).includes('xj-stall-open'))!.props.onClick()
  const opened = renderPage('stalls', pageData, true)
  expect(opened.all.some((node) => node.type === MyStallSheet)).toBe(true)

  const draft: MyStallDraft = { stall: '小禾的摊位', title: '教你用 AI 写文案', intro: '', price: 80, category: 'other', contact: '' }
  // 无痕模式：setItem 抛错 → toast(error)，弹层不关
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => { throw new Error('SecurityError') } })
  expect(opened.all.find((node) => node.type === MyStallSheet)!.props.onSubmit(draft)).toBe(false)
  expect(mock.toast).toHaveBeenCalledWith('这台手机存不了，换个浏览器试试', 'error')
  const stillOpen = renderPage('stalls', pageData, true)
  expect(stillOpen.all.some((node) => node.type === MyStallSheet)).toBe(true)

  // 换回能写的存储：写入成功 → 关弹层、toast、新卡落下（data-placed 由页面在 1300ms 后去掉）
  vi.stubGlobal('localStorage', storage)
  mock.toast.mockReset()
  expect(stillOpen.all.find((node) => node.type === MyStallSheet)!.props.onSubmit(draft)).toBe(true)
  expect(mock.toast).toHaveBeenCalledWith('摊位摆好了')
  expect(readMyStalls('did:plc:xiaohe')).toHaveLength(1)
  const placed = renderPage('stalls', pageData, true)
  expect(placed.all.some((node) => node.type === MyStallSheet)).toBe(false)
  const cardsNow = mineCards(placed.all)
  expect(cardsNow).toHaveLength(1)
  expect(cardsNow[0].props.item.id).toMatch(/^s-\d+$/)
  expect(cardsNow[0].props.placed).toBe(true)
  expect(expandMineCard(cardsNow[0]).tree.props['data-placed']).toBe(true)
  expect(textOf(chipFor(placed.all, '摊位'))).toBe('摊位2')
})
