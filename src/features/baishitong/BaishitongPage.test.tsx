import { isValidElement, type ReactElement, type ReactNode } from 'react'
import { beforeEach, expect, it, vi } from 'vitest'

/** 组件直接按函数调用、检查元素树：项目测试不装 DOM 渲染器（同 ExchangePage 测试）。 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type El = ReactElement<Record<string, any>>
const mock = vi.hoisted(() => ({ hooks: [] as unknown[], index: 0 }))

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
  useEffect: () => undefined,
  useMemo: (factory: () => unknown) => factory(),
}))
vi.mock('@tanstack/react-router', () => ({ Link: () => null }))
vi.mock('~/components/Toast', () => ({ useToast: () => ({ toast: () => undefined, toastNode: null }) }))
// 本机新记的经验单独测（local.ts），这里只看传进来的列表
vi.mock('./local', () => ({ useLocalTips: () => [] }))

import type { Tip } from './data'
import { BaishitongPage } from './BaishitongPage'
import { TipCard } from './TipCard'

function elements(node: ReactNode): El[] {
  if (Array.isArray(node)) return node.flatMap(elements)
  if (!isValidElement<Record<string, unknown>>(node)) return []
  return [node, ...elements(node.props.children as ReactNode)]
}

const tip = (overrides: Partial<Tip> & { id: string }): Tip => ({
  sample: false, question: '摊位费怎么收', category: '社群', tags: [], steps: [], fit: '',
  node: { id: null, name: '示例节点' }, author: { name: '阿岩', handle: 'ayan' }, useful: 1,
  created_at: '2026-11-01T00:00:00.000Z', ...overrides,
})

beforeEach(() => { mock.hooks = []; mock.index = 0 })

it('经验卡列表：示例卡有用数更高也排在真实卡后面', () => {
  const tips = [
    tip({ id: 'sample-1', sample: true, useful: 99, question: '示例：摊位费怎么收' }),
    tip({ id: 'tip-1', useful: 1, question: '真实：摊位费按天收，摆三天就按三天算' }),
  ]
  const tree = BaishitongPage({ tips, toolbox: { apps: [], works: [] }, search: {}, onSearch: () => undefined })
  const cards = elements(tree).filter((node) => node.type === TipCard).map((node) => node.props.tip as Tip)
  expect(cards.map((entry) => entry.id)).toEqual(['tip-1', 'sample-1'])
  expect(cards[0].sample).toBe(false)
})
