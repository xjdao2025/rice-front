import { isValidElement, type ReactElement, type ReactNode } from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

/** 组件直接按函数调用、检查元素树：项目测试不装 DOM 渲染器（同谢谢卡页 / 求助列表测试）。 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type El = ReactElement<Record<string, any>>
const mock = vi.hoisted(() => ({ toast: vi.fn(), writeText: vi.fn() }))

vi.mock('@tanstack/react-router', () => ({ Link: () => null }))
vi.mock('~/components/Toast', () => ({ useToast: () => ({ toast: mock.toast, toastNode: null }) }))
vi.mock('~/components/Avatar', () => ({ Avatar: () => null }))

import { COPY_FAILED } from '~/components/CopyButton'
import { SampleTag } from '~/components/SampleTag'
import { loadCoop, type CoopEvent } from './coop-data'
import {
  buildCoopDraft, COOP_COPY_DONE, COOP_SAMPLE_TOAST, COOP_SITE, coopBarWidths, coopDateLabel, coopFocusEvent, coopMetaLine,
  CoopAmount, CoopBar, CoopDetail, CoopEntry, CoopList, CoopListCard, coopSummary, coopUses, CoopStateBadge,
  CompleteBadge, orderPledges, sortCoopEvents,
} from './CoopPage'

/** 页面里的小组件（卡、进度条、稻米数额、状态徽章）按 props 展开成原生元素，才能读到 meter 和「示例」之类。 */
const expandable = new Set<unknown>([CoopListCard, CoopBar, CoopAmount, CoopStateBadge, CompleteBadge])
function walk(node: ReactNode): ReactNode[] {
  if (Array.isArray(node)) return node.flatMap(walk)
  if (typeof node === 'string' || typeof node === 'number') return [node]
  if (!isValidElement<Record<string, unknown>>(node)) return []
  if (expandable.has(node.type)) return walk((node.type as (props: Record<string, unknown>) => ReactNode)(node.props))
  return [node, ...walk(node.props.children as ReactNode)]
}
const elements = (node: ReactNode) => walk(node).filter((item): item is El => isValidElement(item) && !expandable.has(item.type))
const textOf = (node: ReactNode) => walk(node).map((item) => typeof item === 'string' || typeof item === 'number' ? String(item) : '').join('')
/** 不展开的原始元素，用来取页面里的卡片元素本身。 */
function rawElements(node: ReactNode): El[] {
  if (Array.isArray(node)) return node.flatMap(rawElements)
  if (!isValidElement<Record<string, unknown>>(node)) return []
  return [node, ...rawElements(node.props.children as ReactNode)]
}
const cardsIn = (node: ReactNode) => rawElements(node).filter((item) => item.type === CoopListCard)
const expandCard = (card: El) => {
  const tree = CoopListCard(card.props as Parameters<typeof CoopListCard>[0])
  return { tree, all: elements(tree), text: textOf(tree) }
}
function renderList(events: CoopEvent[]) {
  const tree = CoopList({ events })
  return { tree, all: elements(tree), text: textOf(tree) }
}
function renderDetail(event: CoopEvent | null) {
  const tree = CoopDetail({ event })
  return { tree, all: elements(tree), text: textOf(tree) }
}
const buttons = (all: El[]) => all.filter((node) => node.type === 'button')
const buttonIn = (all: El[], label: string) => buttons(all).find((node) => textOf(node).includes(label))!
const links = (all: El[]) => all.filter((node) => typeof node.props.to === 'string')
const emptyIn = (all: El[]) => all.find((node) => typeof node.props.title === 'string')!
const hasClass = (node: El, className: string) => String(node.props.className ?? '').split(' ').includes(className)

const coopEvents = loadCoop()
const dongji = coopEvents.find((event) => event.id === 'sample-coop-dongji')!
const yingxin = coopEvents.find((event) => event.id === 'sample-coop-yingxin')!

beforeEach(() => {
  mock.toast.mockReset()
  mock.writeText.mockReset()
  mock.writeText.mockResolvedValue(undefined)
  vi.stubGlobal('navigator', { clipboard: { writeText: mock.writeText } })
})
afterEach(() => { vi.unstubAllGlobals() })

it('列表：未凑齐的在前、已凑齐的在后，每张卡有标题、示例胶囊、已确认 / 目标与百分比', () => {
  const { tree, text } = renderList(coopEvents)
  expect(cardsIn(tree).map((node) => node.props.event.id)).toEqual(['sample-coop-dongji', 'sample-coop-yingxin'])
  expect(text).toContain('共创活动')
  expect(text).toContain('几个节点一起出稻米办的事')

  const first = expandCard(cardsIn(tree)[0])
  expect(first.text).toContain('大理冬集')
  expect(first.text).toContain('12月6日 · 大理才村 · 生态市集与手作工作坊')
  expect(first.text).toContain('800')
  expect(first.text).toContain('/ 3,000')
  expect(first.text).toContain('27%')
  expect(first.text).toContain('3 家出 · 1 家还没转')
  expect(first.all.filter((node) => node.type === SampleTag)).toHaveLength(1)
  expect(first.all.find((node) => node.props.role === 'meter')!.props['aria-valuenow']).toBe(800)

  const second = expandCard(cardsIn(tree)[1])
  expect(second.text).toContain('冬集宣传页印刷')
  expect(second.text).toContain('已凑齐')
  expect(second.text).toContain('全部到账')
  // 已凑齐的卡：百分比位置换成「已凑齐」徽章
  expect(second.text).not.toContain('%')
})

it('列表空状态：「还没有共创活动。」，不放按钮', () => {
  const { all } = renderList([])
  const empty = emptyIn(all)
  expect(empty.props.title).toBe('还没有共创活动。')
  expect(empty.props.description).toBe('几个节点想一起办事、一起出稻米，可以在群里说一声')
  expect(empty.props.actions).toBeUndefined()
  expect(empty.props.className).toContain('xj-coop-empty')
})

it('活动页入口卡：共创活动条数用真实数据，展示最需要出力的那一个，整卡进列表', () => {
  const tree = CoopEntry({ events: coopEvents })
  const all = elements(tree)
  const text = textOf(tree)
  expect(text).toContain('共创活动')
  expect(text).toContain('2 个')
  expect(text).toContain('几个节点一起出稻米办的事')
  expect(text).toContain('大理冬集')
  expect(text).toContain('/ 3,000')
  expect(links(all).map((node) => node.props.to)).toEqual(['/events/coop'])
  expect(all.find((node) => node.props.role === 'meter')!.props.className).toContain('is-thin')

  // 没有共创活动：入口卡不渲染
  expect(CoopEntry({ events: [] })).toBeNull()
  expect(links(all)).toHaveLength(1)
})

it('详情（进行中）：标题 / 示例 / 时间地点 / 发起节点 / 进度 / 出资 / 用途 / 代收说明 / 两个动作', () => {
  const { all, text } = renderDetail(dongji)
  expect(text).toContain('大理冬集')
  expect(text).toContain('12月6日 · 大理才村 · 生态市集与手作工作坊')
  expect(text).toContain('云丰耕乡发起')
  expect(all.filter((node) => node.type === SampleTag)).toHaveLength(1)

  // 进度卡：已确认 800、27%、目标 3000，进度条 meter 值一致
  expect(text).toContain('已确认')
  expect(text).toContain('800')
  expect(text).toContain('27%')
  expect(text).toContain('目标 3,000')
  const meter = all.find((node) => node.props.role === 'meter')!
  expect(meter.props['aria-valuenow']).toBe(800)
  expect(meter.props['aria-valuemax']).toBe(3000)
  expect(meter.props['aria-label']).toBe('已确认 800，目标 3,000')

  // 三块内容按「凑了多少 → 谁出的 → 花在哪」排
  expect(text).toContain('谁出了稻米')
  expect(text).toContain('钱花在哪')
  expect(text).toContain('稻米不经过本站，由 示例用户 代收，以官网流水为准。')
  expect(text).toContain('我也出一份')
  expect(text).toContain('复制给群里')

  // 示例活动：两个稻米金按钮照常显示，但不跳转，点了弹提示
  expect(links(all).filter((node) => node.props.to === '/me/grains/send')).toHaveLength(0)
  const sampleSend = buttons(all).filter((node) => hasClass(node, 'xj-btn--grain'))
  expect(sampleSend.map((node) => textOf(node)).sort()).toEqual(['去转', '我也出一份'])
  sampleSend.forEach((node) => node.props.onClick())
  expect(mock.toast).toHaveBeenCalledTimes(2)
  expect(mock.toast).toHaveBeenCalledWith(COOP_SAMPLE_TOAST)

  // 真实条目：「去转」「我也出一份」都去送稻米页，收款人是代收人（不是出资方）
  const sendLinks = links(renderDetail({ ...dongji, sample: false }).all).filter((node) => node.props.to === '/me/grains/send')
  expect(sendLinks).toHaveLength(2)
  expect(sendLinks.every((node) => node.props.search.to === 'sample-shiyonghu')).toBe(true)
})

it('进度条宽度与百分比一致：两段之和不超过 100%，已确认段四舍五入等于显示的百分比', () => {
  for (const event of coopEvents) {
    const summary = coopSummary(event)
    const widths = coopBarWidths(summary)
    expect(Math.round(widths.confirmed)).toBe(summary.pct)
    expect(widths.confirmed + widths.pending).toBeLessThanOrEqual(100)
    const all = elements(CoopBar({ event }))
    const confirmed = all.find((node) => hasClass(node, 'xj-coop-bar__confirmed'))!
    const pending = all.find((node) => hasClass(node, 'xj-coop-bar__pending'))
    expect(Number.parseFloat(confirmed.props.style.width)).toBeCloseTo(widths.confirmed, 6)
    expect(Math.round(Number.parseFloat(confirmed.props.style.width))).toBe(summary.pct)
    if (pending) expect(Number.parseFloat(pending.props.style.width)).toBeCloseTo(widths.pending, 6)
  }
  // 进行中的例子：800 / 3000 = 26.67% → 显示 27%
  expect(coopSummary(dongji).pct).toBe(27)
  expect(coopBarWidths(coopSummary(dongji)).confirmed).toBeCloseTo(26.6667, 3)
  // 已凑齐：整条满格，百分比 100
  expect(coopBarWidths(coopSummary(yingxin)).confirmed).toBe(100)
  expect(coopSummary(yingxin).pct).toBe(100)
})

it('出资行：还没转 → 等确认 → 已到账，三种状态各有图标 + 字 + 底色，只有还没转有「去转」', () => {
  const rows = orderPledges(dongji)
  expect(rows.map((pledge) => pledge.state)).toEqual(['to_send', 'pending', 'confirmed'])
  const { all } = renderDetail(dongji)
  const badges = all.filter((node) => typeof node.props.className === 'string' && node.props.className.startsWith('xj-badge'))
  expect(badges.map((node) => [node.props.className, textOf(node)])).toEqual([
    ['xj-badge xj-badge--grain', '还没转'],
    ['xj-badge xj-badge--neutral', '等确认'],
    ['xj-badge xj-badge--tint', '已到账'],
  ])
  const grainButtons = all.filter((node) => hasClass(node, 'xj-btn--grain'))
  // 我也出一份 + 一条「去转」
  expect(grainButtons).toHaveLength(2)
  // 示例条目：「去转」是按钮，点了只弹提示不跳转
  const transfer = grainButtons.find((node) => textOf(node) === '去转')!
  expect(transfer.type).toBe('button')
  expect(transfer.props['aria-label']).toBe('替 广州国仁绿洲农场 去转 1,600 稻米给 示例用户')
  transfer.props.onClick()
  expect(mock.toast).toHaveBeenCalledWith(COOP_SAMPLE_TOAST)
  expect(links(all).filter((node) => node.props.to === '/me/grains/send')).toHaveLength(0)
  // 真实条目：「去转」是站内 Link，收款人是代收人
  const realAll = renderDetail({ ...dongji, sample: false }).all
  const realTransfer = realAll.find((node) => String(node.props['aria-label'] ?? '').startsWith('替 '))!
  expect(realTransfer.props.to).toBe('/me/grains/send')
  expect(realTransfer.props.search).toEqual({ to: 'sample-shiyonghu' })
  // 三种徽章独立可渲染
  expect(CoopStateBadge({ state: 'to_send' }).props.className).toBe('xj-badge xj-badge--grain')
  expect(CoopStateBadge({ state: 'pending' }).props.className).toBe('xj-badge xj-badge--neutral')
  expect(CoopStateBadge({ state: 'confirmed' }).props.className).toBe('xj-badge xj-badge--tint')
})

it('钱花在哪：分段条宽度按金额比例，图例写明数额和占比；用途合计显示在区块标题右侧', () => {
  const uses = coopUses(dongji.uses)!
  expect(uses.total).toBe(3000)
  expect(uses.rows.map((row) => [row.item, row.pct, row.color])).toEqual([['场地', 17, 1], ['物料', 27, 2], ['讲师与评审', 57, 3]])
  expect(uses.rows.map((row) => row.amount)).toEqual([500, 800, 1700])
  const { all } = renderDetail(dongji)
  const segs = all.filter((node) => hasClass(node, 'xj-coop-uses__seg'))
  expect(segs.map((node) => node.props.style.flex)).toEqual(['500 0 0', '800 0 0', '1700 0 0'])
  expect(all.some((node) => hasClass(node, 'xj-coop-uses-row'))).toBe(true)
  // 占比四舍五入到整数，明细行里能读出来
  expect(textOf(CoopDetail({ event: dongji }))).toContain('57%')
})

it('sample: true 的条目出现「示例」胶囊，sample: false 的不出现（列表与详情）', () => {
  expect(expandCard(cardsIn(renderList([dongji]).tree)[0]).all.some((node) => node.type === SampleTag)).toBe(true)
  expect(renderDetail(dongji).all.some((node) => node.type === SampleTag)).toBe(true)
  const realDongji: CoopEvent = { ...dongji, sample: false }
  expect(expandCard(cardsIn(renderList([realDongji]).tree)[0]).all.some((node) => node.type === SampleTag)).toBe(false)
  expect(renderDetail(realDongji).all.some((node) => node.type === SampleTag)).toBe(false)
})

it('已凑齐（100%）：进度条满格、文案「已凑齐」、没有逐条「去转」，主按钮变成复制报喜', () => {
  const { all, text } = renderDetail(yingxin)
  expect(text).toContain('已凑齐')
  expect(text).toContain('目标 1,200 · 3 家一起凑齐')
  expect(text).toContain('还想出一份？去转给 示例用户')
  // 不再有出资行的「去转」和稻米金按钮
  expect(all.some((node) => hasClass(node, 'xj-btn--grain'))).toBe(false)
  expect(all.filter((node) => node.props['aria-label']?.startsWith('替 '))).toHaveLength(0)
  // 主按钮：复制给群里（primary），进度条满格
  // 示例：降级文字链是按钮，点了不跳转只弹提示
  expect(links(all).filter((node) => node.props.to === '/me/grains/send')).toHaveLength(0)
  const more = buttonIn(all, '还想出一份')
  more.props.onClick()
  expect(mock.toast).toHaveBeenCalledWith(COOP_SAMPLE_TOAST)
  // 真实条目：降级文字链是站内 Link，收款人是代收人
  const realMore = links(renderDetail({ ...yingxin, sample: false }).all).find((node) => node.props.to === '/me/grains/send')!
  expect(textOf(realMore)).toContain('还想出一份？去转给 示例用户')
  expect(realMore.props.search).toEqual({ to: 'sample-shiyonghu' })
  const copy = buttonIn(all, '复制给群里')
  expect(copy.props.className).toContain('xj-btn--primary')
  const meter = all.find((node) => node.props.role === 'meter')!
  expect(meter.props['aria-valuenow']).toBe(1200)
  expect(meter.props['aria-valuemax']).toBe(1200)
  const confirmed = all.find((node) => hasClass(node, 'xj-coop-bar__confirmed'))!
  expect(Number.parseFloat(confirmed.props.style.width)).toBe(100)
})

it('详情找不到 id：一行字「没找到这个共创活动」+「回首页」文字按钮', () => {
  const { all, text } = renderDetail(null)
  expect(text).toContain('没找到这个共创活动')
  const home = links(all).find((node) => node.props.to === '/')!
  expect(textOf(home)).toBe('回首页')
  expect(home.props.className).toContain('xj-btn--text')
})

it('「复制给群里」：复制待转清单成功 toast；失败提示长按复制', async () => {
  const expected = [
    '大理冬集 · 还差 1,600 稻米',
    '广州国仁绿洲农场：1,600 → 转给 @sample-shiyonghu，转完回一句「转了」',
    '目标 3,000，已确认 800',
    `${COOP_SITE}/events/coop/sample-coop-dongji`,
  ].join('\n')
  expect(buildCoopDraft(dongji)).toBe(expected)

  const { all } = renderDetail(dongji)
  const copy = buttonIn(all, '复制给群里')
  await copy.props.onClick()
  expect(mock.writeText).toHaveBeenCalledWith(expected)
  expect(mock.toast).toHaveBeenCalledWith(COOP_COPY_DONE)

  // 已凑齐的报喜文案
  expect(buildCoopDraft(yingxin)).toBe([
    '冬集宣传页印刷 · 稻米凑齐了 1,200/1,200',
    '谢谢 屏南爱故乡合作社、国仁乡建、丹心向阳',
    `${COOP_SITE}/events/coop/sample-coop-yingxin`,
  ].join('\n'))

  mock.toast.mockReset()
  mock.writeText.mockRejectedValueOnce(new Error('denied'))
  const retry = renderDetail(dongji)
  await buttonIn(retry.all, '复制给群里').props.onClick()
  expect(mock.toast).toHaveBeenCalledWith(COPY_FAILED, 'error')
})

it('排序与展示辅助：日期写成月日、入口卡取最缺的那一个、没有用途数据时整块不显示', () => {
  expect(coopDateLabel('2026-12-06')).toBe('12月6日')
  expect(coopDateLabel('2026-12-21')).toBe('12月21日')
  expect(coopMetaLine(dongji)).toBe('12月6日 · 大理才村 · 生态市集与手作工作坊')
  expect(sortCoopEvents([yingxin, dongji]).map((event) => event.id)).toEqual(['sample-coop-dongji', 'sample-coop-yingxin'])
  expect(coopFocusEvent([yingxin, dongji])!.id).toBe('sample-coop-dongji')
  expect(coopFocusEvent([])).toBeNull()
  expect(coopUses([])).toBeNull()
  const withoutUses = renderDetail({ ...dongji, uses: [] })
  expect(withoutUses.text).not.toContain('钱花在哪')
})
