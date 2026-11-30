import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, expect, it, vi } from 'vitest'

import type { Daily } from './data'
import { SHARE_FAIL, SHARE_OK, shareToPlaza } from './share'

const mock = vi.hoisted(() => ({ navigate: vi.fn() }))
// Link 渲染成普通 <a>，地址按 to + params + search + hash 拼，方便断言跳转
vi.mock('@tanstack/react-router', async (original) => ({
  ...await original<typeof import('@tanstack/react-router')>(),
  useRouter: () => ({ navigate: mock.navigate }),
  Link: ({ to, params, search, hash, children, ...rest }: { to: string; params?: Record<string, string>; search?: Record<string, string>; hash?: string; children?: unknown }) => {
    let href = String(to)
    for (const [key, value] of Object.entries(params ?? {})) href = href.replace(`$${key}`, value)
    const query = search ? `?${new URLSearchParams(search).toString()}` : ''
    return <a href={`${href}${query}${hash ? `#${hash}` : ''}`} {...rest as Record<string, unknown>}>{children as React.ReactNode}</a>
  },
}))

import { DailyPage, type DailyPageProps } from './DailyPage'

const day: Daily = {
  date: '2026-11-27', empty: false, nodes: 31, headline: '冬季市集周六开集', stats: { active_nodes: 2, total: 8 }, counts: { segments: 3, items: 8 },
  ledger: [{ label: '有动态节点', value: 2, of: 31 }, { label: '活动', value: 3 }, { label: '任务', value: 1 }, { label: '群里说', value: 4 }],
  overview: { intro: '今天 2 个节点有动态，3 条：', list: ['云南云丰耕乡：冬季市集周六开集'], outro: '广场今天 0 条新帖。' },
  share_text: '📮 乡建日报 · 11月27日\n今天 2 个节点有动态',
  segments: [
    { node: { id: '3mtluovtv2er5', name: '云南云丰耕乡' }, items: [
      { text: '冬季市集周六开集', ref: { type: 'event', id: 'ev-market', amount: 200, meta: ['40 个摊位', '周六 10:00 开始'] } },
      { text: '市集当天找人帮忙看摊', ref: { type: 'task', id: 'tk-stall', amount: 100, per: '人', meta: ['2 个名额'] } },
    ], chats: [] },
    { node: { name: '互助群' }, items: [], chats: ['周六市集几点可以进场布摊？', '九点就可以，早点来能挑位置'] },
  ],
  refs: { events: [], tasks: [], thanks: [] },
}
const props: DailyPageProps = { date: '2026-11-27', day, prev: '2026-10-31', next: null, latest: '2026-11-27' }
const render = (p: Partial<DailyPageProps> = {}) => renderToStaticMarkup(<DailyPage {...props} {...p} />)
const without = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')

beforeEach(() => { mock.navigate.mockReset() })

it('renders the masthead, ledger, overview and every segment card', () => {
  const html = render()
  const text = without(html)
  expect(text).toContain('乡建日报 · 31 个节点')
  expect(text).toContain('11月 · 星期五')
  expect(text).toContain('2026')
  for (const cell of ['有动态节点', '活动', '任务', '群里说']) expect(text).toContain(cell)
  expect(text).toContain('今天 2 个节点有动态，3 条：')
  expect(text).toContain('云南云丰耕乡：冬季市集周六开集')
  expect(text).toContain('广场今天 0 条新帖。')
  expect(text).toContain('01')
  expect(text).toContain('云南云丰耕乡')
  expect(text).toContain('市集当天找人帮忙看摊')
  expect(text).toContain('今天没有群消息')
  expect(text).toContain('02')
  expect(text).toContain('互助群')
  expect(text).toContain('群里在说 · 2 条')
  expect(text).toContain('九点就可以，早点来能挑位置')
  expect(text).toContain('分享到广场')
  expect(text).toContain('‹ 上一期')
  expect(text).toContain('10月31日')
  expect(text).toContain('下一期 ›')
  expect(text).toContain('还没有')
  // 段落进场按序号错开，第 5 段以后都是 240ms
  expect(html).toContain('animation-delay:60ms')
})

it('links reference bars to the event, task, thanks card and post pages', () => {
  const html = render({ day: { ...day, segments: [{ node: { id: 'n1', name: '节点一' }, items: [
    { text: '活动', ref: { type: 'event', id: 'ev1', amount: 100, meta: [] } },
    { text: '任务', ref: { type: 'task', id: 'tk1', amount: 50, per: '人', meta: ['名额 3'] } },
    { text: '谢谢卡', ref: { type: 'thanks', id: 'thanks-sample-1', from: '阿麦', to: '小禾', meta: ['借出微耕机，帮忙翻了半亩菜地'], sample: true } },
    { text: '帖子', ref: { type: 'post', id: 'at://x/1', author: '国仁', meta: ['正文前四十字'] } },
    { text: '已取消', ref: { type: 'event', id: 'ev2', amount: 100, meta: ['x'], closed: '已取消' } },
  ], chats: [] }], counts: { segments: 1, items: 5 } } })
  expect(html).toContain('href="/events/ev1"')
  expect(html).toContain('href="/tasks/tk1"')
  expect(html).toContain('href="/posts?uri=at%3A%2F%2Fx%2F1"')
  expect(html).toContain('href="/nodes/n1"')
  const thanks = html.match(/<a[^>]*class="xj-ref xj-ref--thanks"[^>]*>/)?.[0]
  expect(thanks).toContain('href="/thanks#thanks-sample-1"')
  expect(without(html)).toContain('阿麦 帮了 小禾')
  expect(without(html)).toContain('示例')
  expect(without(html)).toContain('帖子 · 国仁')
  expect(without(html)).toContain('任务 · 奖励 50 /人')
  expect(html).toContain('xj-ref--event is-closed')
  expect(without(html)).toContain('已取消')
})

it('shows sample event and task references without links, and marks a sample issue', () => {
  const html = render({ day: { ...day, sample: true, segments: [{ node: { id: 'n1', name: '节点一' }, items: [
    { text: '示例活动', ref: { type: 'event', id: 'sample-event-1', amount: 200, meta: ['40 个摊位'], sample: true } },
    { text: '示例任务', ref: { type: 'task', id: 'sample-task-1', amount: 100, per: '人', meta: [], sample: true } },
  ], chats: [] }] } })
  expect(html).not.toContain('href="/events/sample-event-1"')
  expect(html).not.toContain('href="/tasks/sample-task-1"')
  expect(html).toContain('<div class="xj-ref xj-ref--event"')
  expect(html).toContain('<div class="xj-ref xj-ref--task"')
  expect(html.match(/xj-sample-tag/g)?.length).toBe(3)
})

it('renders an empty issue with its empty text and no segments, and keeps share and paging', () => {
  const html = render({ date: '2026-10-31', day: { ...day, date: '2026-10-31', empty: true, empty_text: '今天没有新动态', ledger: undefined, overview: { intro: '今天没有新动态：活动、任务、广场、谢谢卡都没有更新。', outro: '明天见。' }, segments: [], headline: undefined, stats: undefined }, prev: null, next: '2026-11-27' })
  const text = without(html)
  expect(text).toContain('今天没有新动态')
  expect(text).toContain('明天见。')
  expect(text).not.toContain('xj-daily-seg"')
  expect(text).not.toContain('有动态节点')
  expect(html).toContain('href="/daily/2026-11-27"')
  expect(html).toContain('disabled')  // 没有上一期
})

it('shows “这一天没有日报” with a link to the latest issue when the date has no JSON', () => {
  const html = render({ date: '2026-11-28', day: null, prev: '2026-11-27', next: null, latest: '2026-11-27' })
  const text = without(html)
  expect(text).toContain('28')
  expect(text).toContain('这一天没有日报。')
  expect(text).toContain('看最新一期')
  expect(html).toContain('href="/daily/2026-11-27"')
  expect(text).not.toContain('总览')
  expect(text).not.toContain('分享到广场')
  expect(html).not.toContain('xj-daily-nav-icon"')  // 没有这一天时不出翻页按钮
  // 日期格式不对也照实显示
  expect(without(render({ date: 'abc', day: null, prev: null, next: null, latest: null }))).toContain('abc')
})

it('bottom actions: 保存图片（主）和 分享到广场（次）并排，旁边藏一张给长图用的二维码', () => {
  const html = render()
  expect(html).toContain('xj-daily-share-row')
  expect(html.match(/<button[^>]*xj-poster-btn[^>]*>/)?.[0]).toContain('xj-btn--primary')
  expect(html.match(/<button[^>]*xj-daily-share[^>]*>/)?.[0]).toContain('xj-btn--secondary')
  expect(without(html)).toContain('保存图片')
  expect(html).toContain('xj-sr-only')
  expect(html).toContain('<svg')
})

it('shares to the plaza: copy first, toast, then open compose; on copy failure only toast', async () => {
  const copied: string[] = []
  const opened: string[] = []
  expect(await shareToPlaza('总览', () => { opened.push('compose') }, async (text) => { copied.push(text) })).toBe(true)
  expect(copied).toEqual(['总览'])
  expect(opened).toEqual(['compose'])
  expect(await shareToPlaza('总览', () => { opened.push('compose') }, async () => { throw new Error('denied') })).toBe(false)
  expect(opened).toEqual(['compose'])
  expect(SHARE_OK).toBe('总览已复制，到发帖页长按粘贴')
  expect(SHARE_FAIL).toBe('没复制成功，长按文字手动复制')
})
