import { isValidElement, type ReactElement, type ReactNode } from 'react'

/** 测试里按 props 直接取字段，不做类型收窄 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type El = ReactElement<Record<string, any>>
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import type { RiceSession } from '~/lib/models'

type Hook = { deps?: readonly unknown[]; cleanup?: () => void; value?: unknown }
const mock = vi.hoisted(() => ({
  hooks: [] as unknown[], index: 0, effects: [] as Array<() => void>,
  navigate: vi.fn(), toast: vi.fn(), find: vi.fn(), session: null as RiceSession | null,
  newSheet: (props: unknown) => null, whoSheet: (props: unknown) => null,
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
    return mock.hooks[index] ?? (mock.hooks[index] = { current: initial })
  },
  useEffect: (effect: () => void | (() => void), deps?: readonly unknown[]) => {
    const index = mock.index++
    const previous = mock.hooks[index] as Hook | undefined
    if (!previous || !deps || deps.some((value, i) => !Object.is(value, previous.deps?.[i]))) {
      mock.effects.push(() => { previous?.cleanup?.(); mock.hooks[index] = { deps, cleanup: effect() } as Hook })
    }
  },
  useMemo: (calculate: () => unknown, deps: readonly unknown[]) => {
    const index = mock.index++
    const previous = mock.hooks[index] as Hook | undefined
    if (!previous || deps.some((value, i) => !Object.is(value, previous.deps?.[i]))) mock.hooks[index] = { deps, value: calculate() } as Hook
    return (mock.hooks[index] as Hook).value
  },
  useCallback: (callback: unknown) => callback,
  useSyncExternalStore: (_subscribe: unknown, get: () => unknown) => get(),
}))
vi.mock('@tanstack/react-router', () => ({ useNavigate: () => mock.navigate, Link: () => null }))
vi.mock('~/components/Toast', () => ({ useToast: () => ({ toast: mock.toast, toastNode: null }) }))
vi.mock('../session/session', () => ({ useStoredSession: () => ({ session: mock.session, isReady: true }) }))
vi.mock('../grains/api', () => ({ findTransferRecipients: mock.find }))
// 弹层不展开（里面是 DOM 弹层），只看页面传给它的 props
vi.mock('./ThanksSheets', () => ({ NewThanksSheet: mock.newSheet, WhoSheet: mock.whoSheet }))

import { loadThanks } from './data'
import { thanksStore } from './store'
import { ThanksCard, cardMode } from './ThanksCard'
import { inTab, prefillFromHelp, ThanksPage, type ThanksSearch } from './ThanksPage'

const session = { token: 'rice-alice', user: { id: 'alice-id', handle: 'alice.example' }, pds: { did: 'did:plc:alice', access_jwt: 'pds-alice' } } as RiceSession

function elements(node: ReactNode): El[] {
  if (Array.isArray(node)) return node.flatMap(elements)
  if (!isValidElement<Record<string, unknown>>(node)) return []
  return [node, ...elements(node.props.children as ReactNode)]
}
const textOf = (node: ReactNode): string => typeof node === 'string' || typeof node === 'number' ? String(node) : Array.isArray(node) ? node.map(textOf).join('') : isValidElement<Record<string, any>>(node) ? textOf(node.props.children as ReactNode) : ''
function flush() { mock.effects.splice(0).forEach((effect) => effect()) }
/** 同一实例重渲染用 keep: true；否则当作重新挂载（hooks 从头来） */
function render(search: ThanksSearch = {}, keep = false) {
  if (!keep) { mock.hooks = []; mock.effects = [] }
  mock.index = 0
  const tree = ThanksPage({ cards: loadThanks(), tab: search.tab, newHelp: search.new, sent: search.sent })
  return { tree, all: elements(tree), text: textOf(tree) }
}
const cards = (all: El[]) => all.filter((node) => node.type === ThanksCard)
const cardFor = (all: El[], id: string) => cards(all).find((node) => node.props.card.id === id)!
const tabs = (all: El[]) => all.filter((node) => node.props.role === 'tab').map((node) => [node.props['aria-selected'], textOf(node)])

beforeEach(() => {
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => undefined, removeItem: () => undefined })
  vi.stubGlobal('requestAnimationFrame', (fn: () => void) => { fn(); return 1 })
  vi.stubGlobal('cancelAnimationFrame', () => undefined)
  vi.stubGlobal('document', { getElementById: () => null })
  mock.hooks = []; mock.effects = []; mock.session = session
  mock.navigate.mockReset(); mock.toast.mockReset()
  thanksStore.resetLocal()
  thanksStore.setBase(loadThanks())
})
afterEach(() => { vi.unstubAllGlobals() })

it('renders the pending tab with the segmented counts (pending / confirmed / all)', () => {
  const { all, text } = render()
  // 7 张示例：4 待确认、3 已确认
  expect(tabs(all)).toEqual([[true, '待确认 4'], [false, '已确认 3'], [false, '全部 7']])
  expect(cards(all).map((node) => node.props.card.id)).toEqual(['thanks-sample-1', 'thanks-sample-2', 'thanks-sample-3', 'thanks-sample-4'])
  expect(text).toContain('群里的每一次帮忙，都值得被记下来。')
  expect(text).toContain('11月24日 · 乡建互助群（示例）')
  expect(text).toContain('11月24日 · 洱海西岸节点群（示例）')
  expect(text).toContain('确认记录只在这台设备上。')
  expect(text).toContain('送出的稻米记在官网账上。')
  expect(text).toContain('我要谢谢某人')
  expect(all.some((node) => node.props.className === 'xj-btn xj-btn--primary xj-fab')).toBe(true)
})

it('passes the sample flag through so cards show the 示例 pill', () => {
  const { all } = render({ tab: 'all' })
  expect(cards(all)).toHaveLength(7)
  expect(cards(all).every((node) => node.props.card.sample)).toBe(true)
})

it('confirming a card turns it green with 去送稻米: state confirmed, just-confirmed flag, stored locally', () => {
  const first = render()
  const card = cardFor(first.all, 'thanks-sample-1')
  expect(card.props.card.state).toBe('pending')
  expect(card.props.justConfirmed).toBe(false)
  card.props.onConfirm('thanks-sample-1')
  const second = render({}, true)
  const confirmed = cardFor(second.all, 'thanks-sample-1')
  expect(confirmed.props.card.state).toBe('confirmed')
  expect(confirmed.props.justConfirmed).toBe(true)
  expect(cardMode(confirmed.props.card)).toBe('confirmed')
  expect(thanksStore.getSnapshot().cards.find((item) => item.id === 'thanks-sample-1')?.state).toBe('confirmed')
  // 分段数字直接变：待确认 3、已确认 4
  expect(tabs(second.all)).toEqual([[true, '待确认 3'], [false, '已确认 4'], [false, '全部 7']])
})

it('deletes to an undo strip and restores it', () => {
  const first = render()
  cardFor(first.all, 'thanks-sample-1').props.onRemove('thanks-sample-1')
  const second = render({}, true)
  const strip = second.all.find((node) => node.props.className === 'xj-thanks-deleted xj-rise-in')
  expect(textOf(strip!)).toContain('已删除 · 阿麦 帮了 小禾')
  expect(mock.toast).toHaveBeenCalledWith('删掉了，可以撤销')
  expect(thanksStore.getSnapshot().cards.some((item) => item.id === 'thanks-sample-1')).toBe(false)
  elements(strip!.props.children).find((node) => node.type === 'button')!.props.onClick()
  expect(cardFor(render({}, true).all, 'thanks-sample-1')).toBeTruthy()
})

it('prefills the new-thanks sheet from ?new=<求助 id>, and opens an empty one when the id is unknown', () => {
  expect(prefillFromHelp('help-sample-1')).toEqual({ helpId: 'help-sample-1', speaker: '小禾', title: '周六帮忙清理茶园枯枝', sample: true })
  expect(prefillFromHelp('nope')).toBeNull()
  const { all } = render({ new: 'help-sample-1' })
  const sheet = all.find((node) => node.type === mock.newSheet)!
  expect(sheet.props.prefill).toEqual({ helpId: 'help-sample-1', speaker: '小禾', title: '周六帮忙清理茶园枯枝', sample: true })
  expect(render({ new: 'nope' }).all.find((node) => node.type === mock.newSheet)?.props.prefill).toBeNull()
  // 不带 ?new= 时不弹
  expect(render().all.some((node) => node.type === mock.newSheet)).toBe(false)
})

it('?sent=<卡 id> marks the card sent, highlights it, switches to 已确认 and drops the param from the address bar', () => {
  const { all } = render({ sent: 'thanks-sample-1' })
  flush()
  expect(thanksStore.getSnapshot().cards.find((item) => item.id === 'thanks-sample-1')).toMatchObject({ sent: true, state: 'confirmed' })
  // 导航后 search 只剩 tab，sent 已去掉；再渲染一次（同一实例）卡片带 arrived
  const second = render({ tab: 'confirmed' }, true)
  expect(cards(second.all).length).toBeGreaterThan(0)
  const card = cardFor(second.all, 'thanks-sample-1')
  expect(card.props.arrived).toBe(true)
  expect(card.props.card.sent).toBe(true)
  expect(mock.navigate).toHaveBeenCalledWith({ to: '/thanks', search: { tab: 'confirmed' }, replace: true })
  expect(inTab('confirmed', card.props.card)).toBe(true)
})

it('switching tabs navigates with replace and keeps the address bar in sync', () => {
  const { all } = render()
  const confirmed = all.find((node) => node.props.role === 'tab' && textOf(node).startsWith('已确认'))!
  confirmed.props.onClick()
  expect(mock.navigate).toHaveBeenCalledWith({ to: '/thanks', search: { tab: 'confirmed' }, replace: true })
})

it('shows the empty state when every card is gone', () => {
  for (const card of loadThanks()) thanksStore.remove(card.id)
  const { text } = render()
  expect(text).toContain('还没有谢谢卡。')
  expect(text).toContain('有人帮了你，可以先记一笔。')
  expect(text).not.toContain('xj-thanks-card')
})

it('opens 这是谁？ for a confirmed card without an account, and resolves the whole nickname afterwards', () => {
  thanksStore.confirm('thanks-sample-2')
  const card = cardFor(render({ tab: 'confirmed' }).all, 'thanks-sample-2')
  expect(cardMode(card.props.card)).toBe('who')
  card.props.onWho(card.props.card)
  const sheet = render({ tab: 'confirmed' }, true).all.find((node) => node.type === mock.whoSheet)
  expect(sheet?.props.card.id).toBe('thanks-sample-2')
  thanksStore.resolveHandle('石头', 'shitou.example')
  const resolved = cardFor(render({ tab: 'confirmed' }, true).all, 'thanks-sample-2')
  expect(resolved.props.card.helper_handle).toBe('shitou.example')
  expect(cardMode(resolved.props.card)).toBe('confirmed')
})
