import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, expect, it, vi } from 'vitest'

vi.mock('@tanstack/react-router', async (original) => ({
  ...await original<typeof import('@tanstack/react-router')>(),
  Link: ({ to, params, search, children, ...rest }: { to: string; params?: Record<string, string>; search?: Record<string, string>; children?: unknown }) => {
    let href = String(to)
    for (const [key, value] of Object.entries(params ?? {})) href = href.replace(`$${key}`, value)
    if (search && Object.keys(search).length) href += `?${new URLSearchParams(search)}`
    return <a href={href} {...rest as Record<string, unknown>}>{children as React.ReactNode}</a>
  },
}))

// 「乡建市集」的数走兑换页同一个服务端函数；测试里替换掉，不连后端。
const mockExchange = vi.hoisted(() => ({ getExchangeSummary: vi.fn() }))
vi.mock('~/features/alliance/ExchangePage', () => ({ getExchangeSummary: mockExchange.getExchangeSummary }))

import { thanksStore } from '~/features/thanks/store'

import TodayRuralCard, { dailySummary, latestTodayDaily, loadExchangeTodayCount, TodayRuralCardView, todayCells } from './TodayRuralCard'

const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')

beforeEach(() => { thanksStore.resetLocal(); mockExchange.getExchangeSummary.mockReset() })

it('renders one daily cell and three small cells with numbers or 去看看, never 0', () => {
  const html = renderToStaticMarkup(<TodayRuralCard />)
  const body = text(html)
  // 日报通栏：日期印 27 · 11月 周五，第二行计数，头条
  expect(body).toContain('今日乡建')
  expect(body).toContain('27')
  expect(body).toContain('11月 周五')
  expect(body).toContain('2 个节点有动态 · 8 条')
  expect(body).toContain('冬季市集周六开集，摊位和看摊都可以用稻米结算')
  expect(html).toContain('href="/daily/2026-11-27"')
  // 三小格：谢谢卡 7 张（JSON 7 张示例）、求助 4 条、乡建市集还没取到数 → 去看看
  expect(body).toContain('谢谢卡')
  expect(body).toContain('7')
  expect(body).toContain('张')
  expect(body).toContain('求助')
  expect(body).toContain('4')
  expect(body).toContain('条')
  expect(body).toContain('乡建市集')
  expect(body).toContain('去看看')
  expect(html).toContain('href="/thanks"')
  expect(html).toContain('href="/tasks?tab=help"')
  expect(html).toContain('href="/alliance/exchange"')
  // 四格都是整块可点，各带全句 aria-label
  expect(html).toContain('aria-label="谢谢卡 7 张"')
  expect(html).toContain('aria-label="求助 4 条"')
  expect(html).toContain('aria-label="乡建市集，去看看"')
  expect(html).toContain('aria-label="乡建日报，11月27日，2 个节点有动态 · 8 条，')
  // 没有 emoji，没有 0
  expect(html).not.toMatch(/[\u{1F300}-\u{1FAFF}]/u)
  expect(html).not.toMatch(/xj-today-num">0</)
  // 数据是示例：标题旁有「示例」胶囊
  expect(html).toContain('xj-sample-tag')
})

it('writes the right fallback for each cell: 还没有 / 都帮完了 / 去看看', () => {
  const [thanks, help, exchange] = todayCells(0, 0, null)
  expect(thanks).toMatchObject({ count: 0, zero: '还没有', unit: '张' })
  expect(help).toMatchObject({ count: 0, zero: '都帮完了' })
  expect(exchange).toMatchObject({ count: null, zero: '去看看' })
  const html = renderToStaticMarkup(<TodayRuralCard />)
  expect(html).not.toContain('xj-today-num">0<')
  expect(text(html)).toContain('去看看')
})

it('shows the exchange count when the server fn returns a number', async () => {
  mockExchange.getExchangeSummary.mockResolvedValueOnce({ pile: [], total: 40, cheapest: null })
  const count = await loadExchangeTodayCount()
  expect(count).toBe(40)
  expect(mockExchange.getExchangeSummary).toHaveBeenCalledTimes(1)
  const html = renderToStaticMarkup(<TodayRuralCardView exchangeCount={count} />)
  const body = text(html)
  // 乡建市集：数字 40 + 单位「样」，aria-label 写全句
  expect(body).toContain('乡建市集')
  expect(body).toContain('40')
  expect(body).toContain('样')
  expect(body).not.toContain('乡建市集 去看看')
  expect(html).toContain('aria-label="乡建市集 40 样"')
})

it('keeps 去看看 when the server fn fails', async () => {
  mockExchange.getExchangeSummary.mockRejectedValueOnce(new Error('网络不太好'))
  expect(await loadExchangeTodayCount()).toBeNull()
  const html = renderToStaticMarkup(<TodayRuralCardView exchangeCount={null} />)
  expect(text(html)).toContain('乡建市集 去看看')
  expect(html).toContain('aria-label="乡建市集，去看看"')
  expect(html).toContain('href="/alliance/exchange"')
})

it('summarises the latest issue and falls back to counts when stats are missing', () => {
  const latest = latestTodayDaily()
  expect(latest?.date).toBe('2026-11-27')
  expect(dailySummary(latest!)).toMatchObject({ stamp: { day: '27', label: '11月 周五' }, meta: '2 个节点有动态 · 8 条' })
  expect(dailySummary({ ...latest!, stats: undefined })).toMatchObject({ meta: '3 个节点有动态 · 5 条' })
  // 空日报：日期印照常，第二行「这天没有新动态」，没有头条
  const empty = dailySummary({ ...latest!, empty: true, headline: undefined })
  expect(empty.meta).toBe('这天没有新动态')
  expect(empty.headline).toBeNull()
  // 群段日报（active_nodes 为 0）
  expect(dailySummary({ ...latest!, stats: { active_nodes: 0, total: 4 } }).meta).toBe('群里有动态 · 4 条')
})
