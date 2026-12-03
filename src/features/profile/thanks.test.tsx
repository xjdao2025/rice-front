import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import type { RiceWallet, WalletEntry } from '../grains/api'

vi.mock('@tanstack/react-router', () => ({ Link: ({ children, to }: { children: unknown; to: string }) => <a href={to}>{children as string}</a> }))

import { thanksFromWallet } from './thanks'
import { ThanksList, thanksTime } from './ThanksList'

const me = { id: 'me', nickname: '小禾', handle: 'xiaohe.example' }
const other = { id: 'other', nickname: '', handle: 'xiaomai.example' }
const entry = (overrides: Partial<WalletEntry>): WalletEntry => ({ id: 'e', kind: 'gift', amount: 10, memo: '辛苦啦', subject_uri: null, inserted_at: '2026-11-28T06:00:00Z', from_user: other, to_user: me, ...overrides })

it('从稻米流水里拆出带留言的「收到的」和「我送出的」，没留言和非转账的不要', () => {
  const wallet: RiceWallet = { balance: 0, frozen: 0, earned: 0, entries: [
    entry({ id: '1', memo: '谢谢帮忙搬米', amount: 20 }),
    entry({ id: '2', memo: '   ' }),
    entry({ id: '3', kind: 'task_reward', memo: '任务奖励' }),
    entry({ id: '4', from_user: me, to_user: other, memo: '摊位辛苦啦', amount: 5 }),
    entry({ id: '5', from_user: null, memo: '匿名' }),
  ] }
  expect(thanksFromWallet(wallet, 'me')).toEqual({
    received: [
      { fromName: 'xiaomai.example', memo: '谢谢帮忙搬米', amount: 20, at: '2026-11-28T06:00:00Z' },
      { fromName: '一位伙伴', memo: '匿名', amount: 10, at: '2026-11-28T06:00:00Z' },
    ],
    sent: [{ fromName: 'xiaomai.example', memo: '摊位辛苦啦', amount: 5, at: '2026-11-28T06:00:00Z' }],
  })
})

it('7 天内显示相对时间，更早显示北京时间的日期', () => {
  const now = Date.parse('2026-11-30T12:00:00Z')
  expect(thanksTime('2026-11-30T11:59:30Z', now)).toBe('刚刚')
  expect(thanksTime('2026-11-30T11:15:00Z', now)).toBe('45 分钟前')
  expect(thanksTime('2026-11-30T02:00:00Z', now)).toBe('10 小时前')
  expect(thanksTime('2026-11-27T12:00:00Z', now)).toBe('3 天前')
  expect(thanksTime('2026-11-01T17:00:00Z', now)).toBe('11月2日')
  expect(thanksTime('2025-12-31T15:00:00Z', now)).toBe('2025年12月31日')
  expect(thanksTime('not-a-date', now)).toBe('')
})

it('最多列 3 条，多了给「查看稻米记录」；空的、加载中、出错各有一句', () => {
  const items = Array.from({ length: 4 }, (_, index) => ({ fromName: `伙伴${index}`, memo: `留言${index}`, amount: index + 1, at: '2026-11-28T06:00:00Z' }))
  const html = renderToStaticMarkup(<ThanksList items={items} loading={false} moreHref="/me/grains" />)
  expect(html.match(/class="thanks-item"/g)).toHaveLength(3)
  expect(html).toContain('留言0')
  expect(html).not.toContain('留言3')
  expect(html).toContain('3 稻米')
  expect(html).toContain('href="/me/grains"')
  expect(renderToStaticMarkup(<ThanksList items={items.slice(0, 2)} loading={false} moreHref="/me/grains" />)).not.toContain('查看稻米记录')
  expect(renderToStaticMarkup(<ThanksList items={[]} loading={false} />)).toContain('还没有人送过稻米。')
  expect(renderToStaticMarkup(<ThanksList items={[]} loading />)).toContain('正在加载收到的感谢')
  expect(renderToStaticMarkup(<ThanksList items={[]} loading={false} error="x" />)).toContain('没加载出来。')
})
