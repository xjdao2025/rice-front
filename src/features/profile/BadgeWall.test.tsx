import { isValidElement, type ReactElement, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, expect, it, vi } from 'vitest'

// 测试环境没有 DOM（仓库统一用 react-dom/server），点击只能走「直接调用组件、手动调回调再重渲染」这条老路，
// 与 notifications/read-state.test.tsx 一致：把 useState 换成可读写的槽位。
const state = vi.hoisted(() => ({ values: [] as unknown[], index: 0 }))

vi.mock('react', async (original) => ({
  ...await original<typeof import('react')>(),
  useState: <T,>(initial: T) => {
    const index = state.index++
    if (!(index in state.values)) state.values[index] = initial
    return [state.values[index] as T, (value: T | ((current: T) => T)) => {
      state.values[index] = typeof value === 'function' ? (value as (current: T) => T)(state.values[index] as T) : value
    }] as const
  },
}))

import { DetailDialog } from '~/components/DetailDialog'
import { BadgeWall, type Badge } from './BadgeWall'

// 接口实测的 13 枚（含 3 枚同名「乡建之星」），只有第二枚已获得。
const names = ['badge', '乡建之星', '终身成就', '乡建之星', '乡建之星“25周年”', '开拓先锋', '特殊贡献', '传播达人', '“思”路行者', '鼎力支持', '服务标兵', '乡建新秀', '乡建之星']
const badges: Badge[] = names.map((name, index) => ({
  id: `badge-${index}`,
  name,
  awardedAt: index === 1 ? '2026-11-28T02:00:00Z' : null,
}))

function elements(node: ReactNode): Array<ReactElement<Record<string, unknown>>> {
  if (Array.isArray(node)) return node.flatMap(elements)
  if (!isValidElement<Record<string, unknown>>(node)) return []
  return [node, ...elements(node.props.children as ReactNode)]
}

function renderWall() {
  state.index = 0
  return elements(BadgeWall({ badges, loading: false }))
}

beforeEach(() => { state.values = [] })

it('renders all 13 badges and greys the ones not awarded', () => {
  const html = renderToStaticMarkup(<BadgeWall badges={badges} loading={false} />)
  expect((html.match(/class="badge-dot/g) ?? []).length).toBe(13)
  expect((html.match(/badge-dot--locked/g) ?? []).length).toBe(12)
  expect(html).toContain('勋章 (1/13)')
  expect(html).toContain('还没获得')
})

it('opens the detail dialog with the name, note and awarded date', () => {
  const dot = renderWall().find((element) => element.type === 'button' && element.props.className === 'badge-dot')
  expect(dot?.props['aria-label']).toBe('乡建之星，查看勋章')
  ;(dot!.props.onClick as () => void)()
  const dialog = renderWall().find((element) => element.type === DetailDialog)
  expect(dialog?.props.title).toBe('乡建之星')
  const body = renderToStaticMarkup(<>{dialog!.props.children as ReactNode}</>)
  expect(body).toContain('获得于 2026年11月28日')
  expect(body).toContain('在社区里持续出力')
})

it('keeps locked badges non-clickable', () => {
  const locked = renderWall().filter((element) => String(element.props.className).includes('badge-dot--locked'))
  expect(locked).toHaveLength(12)
  expect(locked.every((element) => element.type === 'span' && element.props.onClick === undefined)).toBe(true)
})
