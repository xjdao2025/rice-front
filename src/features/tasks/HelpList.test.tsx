import { isValidElement, type ReactElement, type ReactNode } from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

/** 测试里按 props 直接取字段，不做类型收窄（同感谢卡页测试） */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type El = ReactElement<Record<string, any>>
const mock = vi.hoisted(() => ({
  hooks: [] as unknown[], index: 0,
  navigate: vi.fn(), toast: vi.fn(), writeText: vi.fn(),
}))

// 组件直接按函数调用、检查元素树：项目测试不装 DOM 渲染器，这也是感谢卡页测试的做法。
vi.mock('react', async (original) => ({
  ...await original<typeof import('react')>(),
  useState: (initial: unknown) => {
    const index = mock.index++
    if (!(index in mock.hooks)) mock.hooks[index] = typeof initial === 'function' ? (initial as () => unknown)() : initial
    const hooks = mock.hooks
    return [hooks[index], (value: unknown) => { hooks[index] = typeof value === 'function' ? (value as (previous: unknown) => unknown)(hooks[index]) : value }]
  },
}))
vi.mock('@tanstack/react-router', () => ({ useNavigate: () => mock.navigate }))
vi.mock('~/components/Toast', () => ({ useToast: () => ({ toast: mock.toast, toastNode: null }) }))
vi.mock('~/components/Avatar', () => ({ Avatar: () => null }))

import { SampleTag } from '~/components/SampleTag'
import { loadHelp, type HelpItem } from './help'
import { relativeTime } from '~/features/thanks/store'
import { CAN_HELP_TOAST, HelpCard, HelpList, SAMPLE_TASK_TOAST, displayAsk, taskCopyText } from './HelpList'

type CardProps = Parameters<typeof HelpCard>[0]
function elements(node: ReactNode): El[] {
  if (Array.isArray(node)) return node.flatMap(elements)
  if (!isValidElement<Record<string, unknown>>(node)) return []
  return [node, ...elements(node.props.children as ReactNode)]
}
const textOf = (node: ReactNode): string => typeof node === 'string' || typeof node === 'number' ? String(node) : Array.isArray(node) ? node.map(textOf).join('') : isValidElement<Record<string, any>>(node) ? textOf(node.props.children as ReactNode) : ''
const cards = (all: El[]) => all.filter((node) => node.type === HelpCard)
const cardFor = (all: El[], id: string) => cards(all).find((node) => node.props.item.id === id)!
const buttonIn = (all: El[], label: string) => all.find((node) => node.type === 'button' && textOf(node).includes(label))!
const itemFor = (id: string) => loadHelp().find((item) => item.id === id)!

/** 渲染一张求助卡本身（卡是纯展示组件，动作回调由 HelpList 注入）。 */
function renderCard(item: HelpItem, overrides: Partial<CardProps> = {}) {
  const props: CardProps = { item, open: false, onToggle: vi.fn(), onCanHelp: vi.fn(), onCompose: vi.fn(), onThanks: vi.fn(), ...overrides }
  const tree = HelpCard(props)
  return { tree, all: elements(tree), text: textOf(tree), props }
}
/** 渲染 HelpList，取出每张卡的 element；动作接线（去发任务 / 写谢谢卡）从卡的 props 走。 */
function renderList(items: HelpItem[] = loadHelp()) {
  const onSeeTasks = vi.fn()
  mock.hooks = []
  mock.index = 0
  const tree = HelpList({ items, onSeeTasks })
  return { tree, all: elements(tree), text: textOf(tree), onSeeTasks }
}

beforeEach(() => {
  mock.hooks = []; mock.index = 0
  mock.navigate.mockReset(); mock.toast.mockReset(); mock.writeText.mockReset()
  mock.writeText.mockResolvedValue(undefined)
  vi.stubGlobal('navigator', { clipboard: { writeText: mock.writeText } })
  vi.stubGlobal('window', { setTimeout: () => 1 })
})
afterEach(() => { vi.unstubAllGlobals() })

it('renders every help item as a card: quote, speaker, group and relative time', () => {
  const items = loadHelp()
  const list = renderList()
  expect(cards(list.all)).toHaveLength(items.length)
  expect(list.text).toContain('求助是从群聊里挑出来的')

  const card = renderCard(itemFor('help-sample-2'))
  expect(card.text).toContain('下午的冬集还缺两个帮忙看摊的，两点到五点，谁有空')
  expect(card.text).toContain('云丰耕乡')
  expect(card.text).toContain('乡建互助群（示例）')
  expect(card.text).toContain(relativeTime('2026-11-27T09:40:05+08:00'))

  // 三个动作：主按钮「我能帮」+ 两个文字链
  expect(buttonIn(card.all, '我能帮')).toBeTruthy()
  expect(buttonIn(card.all, '去发任务')).toBeTruthy()
  expect(buttonIn(card.all, '帮完了，写谢谢卡')).toBeTruthy()
})

it('shows only the domain of links in the quote: the quote is evidence, not an entry', () => {
  expect(displayAsk('报名页 https://example.org/ 打不开')).toBe('报名页 example.org 打不开')
  expect(displayAsk('没有链接的原话')).toBe('没有链接的原话')
})

it('marks sample items with the 示例 pill and leaves real ones without it', () => {
  const tagsOf = (item: HelpItem) => elements(renderCard(item).tree).filter((node) => node.type === SampleTag)
  expect(tagsOf(itemFor('help-sample-1'))).toHaveLength(1)
  expect(tagsOf(itemFor('help-sample-2'))).toHaveLength(1)
  expect(tagsOf({ ...itemFor('help-sample-1'), sample: false })).toHaveLength(0)
})

it('shows the empty state with 去看任务 when the group has no help', () => {
  const { all, onSeeTasks } = renderList([])
  const empty = all.find((node) => node.props.title === '这几天群里没有求助。')!
  expect(empty).toBeTruthy()
  expect(empty.props.className).toContain('xj-empty')
  const action = elements(empty.props.actions as ReactNode).find((node) => node.type === 'button')!
  expect(textOf(action)).toBe('去看任务')
  action.props.onClick()
  expect(onSeeTasks).toHaveBeenCalledTimes(1)
})

it('「帮完了，写谢谢卡」jumps to /thanks?new=<求助 id>', () => {
  const list = renderList()
  const card = cardFor(list.all, 'help-sample-3')
  // 用 HelpList 注入到卡上的真实回调渲染，再点按钮，验证整条线
  buttonIn(elements(HelpCard(card.props as CardProps)), '帮完了，写谢谢卡').props.onClick()
  expect(mock.navigate).toHaveBeenCalledWith({ to: '/thanks', search: { new: 'help-sample-3' } })
  expect(mock.navigate).toHaveBeenCalledTimes(1)
})

it('「我能帮」copies 我能帮：<标题> and toasts the group reminder', async () => {
  const list = renderList()
  const card = cardFor(list.all, 'help-sample-3')
  await buttonIn(elements(HelpCard(card.props as CardProps)), '我能帮').props.onClick()
  expect(mock.writeText).toHaveBeenCalledWith('我能帮：帮忙改新米网店详情页文案')
  expect(mock.toast).toHaveBeenCalledWith(CAN_HELP_TOAST)
})

it('「去发任务」on a sample item does not copy or leave the page', () => {
  const list = renderList()
  const card = cardFor(list.all, 'help-sample-1')
  buttonIn(elements(HelpCard(card.props as CardProps)), '去发任务').props.onClick()
  expect(mock.toast).toHaveBeenCalledWith(SAMPLE_TASK_TOAST)
  expect(mock.writeText).not.toHaveBeenCalled()
  expect(mock.navigate).not.toHaveBeenCalled()
})

it('builds the task copy text with 标题 / 说明 / 要求 / 每人稻米', () => {
  expect(taskCopyText(itemFor('help-sample-2'))).toBe([
    '标题：冬集看摊三小时',
    '说明：云丰耕乡在群里找两个人，下午 14:00–17:00 在冬集帮忙看摊。',
    '要求：两点前到摊位，看摊三小时，收摊时和摊主交接稻米收款记录。',
    '每人稻米：100',
  ].join('\n'))
})
