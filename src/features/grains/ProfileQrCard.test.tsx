import { isValidElement, type ReactElement, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { SocialProfile } from '~/lib/models'

/**
 * 主页收款码卡。测试环境是 node，没有 DOM / canvas：
 * 这里既用 renderToStaticMarkup 看静态结构，也直接调组件拿按钮回调，
 * 确认「保存图片」在拿不到二维码 svg 或 canvas 时只显示失败文案、不抛错。
 */
const mock = vi.hoisted(() => ({ values: [] as unknown[], index: 0 }))
vi.mock('react', async (original) => ({
  ...await original<typeof import('react')>(),
  useState: (initial: unknown) => {
    const index = mock.index++
    if (!(index in mock.values)) mock.values[index] = initial
    return [mock.values[index], (value: unknown) => {
      mock.values[index] = typeof value === 'function' ? (value as (current: unknown) => unknown)(mock.values[index]) : value
    }]
  },
  useRef: (initial: unknown) => {
    const index = mock.index++
    return mock.values[index] ?? (mock.values[index] = { current: initial })
  },
}))

import { ProfileQrCard } from './ProfileQrCard'

const profile = {
  did: 'did:plc:alice', handle: 'alice.example', displayName: '爱丽丝',
  followersCount: 0, followsCount: 0, postsCount: 0,
} as SocialProfile
const link = 'https://community.example/profile/did%3Aplc%3Aalice?send=1'

function elements(node: ReactNode): Array<ReactElement<Record<string, unknown>>> {
  if (Array.isArray(node)) return node.flatMap(elements)
  if (!isValidElement<Record<string, unknown>>(node)) return []
  return [node, ...elements(node.props.children as ReactNode)]
}
function draw() {
  mock.index = 0
  return elements(ProfileQrCard({ profile }))
}
const field = (label: string) => draw().find((node) => node.props.label === label)?.props
const alertText = () => draw().find((node) => node.props.role === 'alert')?.props.children

beforeEach(() => {
  mock.values = []; mock.index = 0
  vi.stubGlobal('window', { location: { origin: 'https://community.example' }, print: vi.fn() })
})
afterEach(() => { mock.values = []; mock.index = 0; vi.unstubAllGlobals() })

it('渲染出主标题、引导文案和三个操作', () => {
  vi.unstubAllGlobals()
  mock.index = 0
  const html = renderToStaticMarkup(<ProfileQrCard profile={profile} />)
  expect(html).toContain('我的收款码')
  expect(html).toContain('扫码送我稻米')
  expect(html).toContain('@alice.example')
  expect(html).toContain('打印出来贴在摊位上。')
  expect(html).toContain('保存图片')
  expect(html).toContain('打印')
  expect(html).toContain('复制接收链接')
})

it('用主页资料拼出收款链接，并把二维码画成 140', () => {
  const qr = draw().find((node) => node.props.value === link)
  expect(qr).toBeDefined()
  expect(qr?.props.size).toBe(140)
  expect(field('保存图片')).toBeDefined()
  expect(field('打印')).toBeDefined()
})

it('拿不到二维码 svg 时点保存只显示失败文案，不抛错', async () => {
  expect(field('保存图片')).toBeDefined()
  // 测试环境里 ref 指向 null，等同于浏览器没能渲染出二维码
  await expect((field('保存图片')!.clickAction as () => Promise<void>)()).resolves.toBeUndefined()
  expect(alertText()).toBe('没能生成图片。长按二维码也可以保存。')
  expect(field('保存图片')!.isDisabled).toBe(false)
})

it('有了 svg 但环境里没有 canvas 时同样给失败文案', async () => {
  expect(field('保存图片')).toBeDefined()
  // 第 5 个 hook 是 qrRef：塞一个假 svg，exportQrPng 走到画布那步会失败
  const querySelector = vi.fn(() => ({}))
  ;(mock.values[4] as { current: unknown }).current = { querySelector }
  await expect((field('保存图片')!.clickAction as () => Promise<void>)()).resolves.toBeUndefined()
  expect(querySelector).toHaveBeenCalledTimes(1)
  expect(alertText()).toBe('没能生成图片。长按二维码也可以保存。')
})

it('点打印调浏览器的打印对话框', () => {
  expect(field('打印')).toBeDefined()
  ;(field('打印')!.onClick as () => void)()
  expect((window.print as () => void)).toHaveBeenCalled()
})

it('复制接收链接后按钮改为已复制，复制失败给出提示', async () => {
  const writeText = vi.fn().mockResolvedValue(undefined)
  vi.stubGlobal('navigator', { clipboard: { writeText } })
  await (field('复制接收链接 ›')!.clickAction as () => Promise<void>)()
  expect(writeText).toHaveBeenCalledWith(link)
  expect(field('已复制接收链接')).toBeDefined()

  vi.stubGlobal('navigator', { clipboard: { writeText: vi.fn().mockRejectedValue(new Error('denied')) } })
  await (field('已复制接收链接')!.clickAction as () => Promise<void>)()
  expect(alertText()).toBe('没能复制。请手动复制接收链接。')
})
