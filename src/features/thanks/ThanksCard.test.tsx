import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'

import { loadThanks } from './data'

vi.mock('@tanstack/react-router', async (original) => ({
  ...await original<typeof import('@tanstack/react-router')>(),
  Link: ({ to, search, children, ...rest }: { to: string; search?: Record<string, string | undefined>; children?: unknown }) => {
    const query = new URLSearchParams(Object.entries(search ?? {}).filter((pair): pair is [string, string] => !!pair[1])).toString()
    return <a href={`${to}${query ? `?${query}` : ''}`} {...rest as Record<string, unknown>}>{children as React.ReactNode}</a>
  },
}))

import { cardMode, SAMPLE_SEND_TOAST, sendSearch, ThanksCard } from './ThanksCard'
import { mergeThanks, relativeTime, THANKS_FALLBACK_DATE, type ThanksView } from './store'

const cards = loadThanks()
const view = (id: string, overrides: Record<string, unknown> = {}): ThanksView => ({ ...mergeThanks(cards, {}).find((card) => card.id === id)!, ...overrides })
const render = (card: ThanksView, extra: Partial<Parameters<typeof ThanksCard>[0]> = {}) => renderToStaticMarkup(<ThanksCard card={card} onConfirm={() => undefined} onRemove={() => undefined} onWho={() => undefined} {...extra} />)
const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')

it('renders a pending card: grey bar, 确认 + 改一句, evidence toggle with group and time', () => {
  const html = render(view('thanks-sample-1'))
  expect(html).toContain('data-state="pending"')
  expect(text(html)).toContain('阿麦 帮了 小禾')
  expect(text(html)).toContain('借出微耕机，帮忙翻了半亩菜地')
  expect(text(html)).toContain('影响：省了两天人工')
  expect(text(html)).toContain('原话 3 句')
  expect(text(html)).toContain('乡建互助群（示例）')
  expect(text(html)).toContain(relativeTime(THANKS_FALLBACK_DATE))
  expect(html).toContain('确认，记下来')
  expect(html).toContain('改一句')
  expect(html).not.toContain('去送稻米')
  expect(html).not.toContain('xj-seal')
  expect(html).toContain('aria-label="删除这张谢谢卡"')
})

it('shows the 示例 pill on sample cards only, in every state', () => {
  expect(render(view('thanks-sample-1'))).toContain('xj-sample-tag')
  expect(render(view('thanks-sample-5'))).toContain('xj-sample-tag')
  // 正式数据（sample: false）不长胶囊，状态变了也一样
  expect(render(view('thanks-sample-1', { sample: false }))).not.toContain('xj-sample-tag')
  expect(render(view('thanks-sample-1', { sample: false, state: 'confirmed' }))).not.toContain('xj-sample-tag')
})

it('turns the bar green and shows 去送稻米 once confirmed with a handle; sample cards keep the link but it is the same element', () => {
  const card = view('thanks-sample-1', { state: 'confirmed' })
  expect(cardMode(card)).toBe('confirmed')
  const html = render(card, { justConfirmed: true })
  expect(html).toContain('data-state="confirmed"')
  expect(html).toContain('data-just-confirmed')
  expect(html).toContain('xj-seal')
  expect(html).toContain('去送稻米')
  expect(html).toContain('只说谢谢')
  expect(html).not.toContain('确认，记下来')
  expect(html).not.toContain('改一句')
  expect(html).toContain('href="/me/grains/send?to=sample-amai"')
  expect(sendSearch(card)).toEqual({ to: 'sample-amai' })
  expect(SAMPLE_SEND_TOAST).toBe('这是示例，不会真的转出')
})

it('asks 这是谁？ when the helper has no account, and shows 已送稻米 after the receipt page', () => {
  const who = view('thanks-sample-2', { state: 'confirmed' })
  expect(cardMode(who)).toBe('who')
  const html = render(who)
  expect(html).toContain('这是谁？')
  expect(html).toContain('对上官网账号后才能送稻米')
  expect(html).not.toContain('去送稻米')
  const sent = view('thanks-sample-1', { state: 'confirmed', sent: true })
  expect(cardMode(sent)).toBe('sent')
  const sentHtml = render(sent, { arrived: true })
  expect(sentHtml).toContain('data-state="sent"')
  expect(sentHtml).toContain('xj-arrive')
  expect(sentHtml).toContain('已送稻米')
  expect(sentHtml).toContain('再送一些')
  expect(sentHtml).toContain('只说谢谢')
  expect(sentHtml).not.toContain('xj-btn--grain"')
})
