import { expect, it, vi } from 'vitest'

// 摊位栏的真实摊位排在示例摊位前面。摊位数据在 loadExchangeData 里组装，
// 线上接口换成本地假数据（活动 / 任务 / 商品都给空页，只看摊位栏）。
vi.mock('~/features/market/vendors', () => ({
  loadVendors: () => [
    { name: '小禾菜园', handle: 'xiaohe.web5.xjdao.xyz', item: '一篮当季蔬菜', price: 80, spot: '市集 A2', note: '当季有什么装什么', active: true, sample: false },
    { name: '丹心向阳', handle: 'danxinxiangyang.web5.xjdao.xyz', item: '茶位一小时', price: 5, spot: '市集 C1', note: '自带瓶子来装', active: true, sample: true },
  ],
}))
vi.mock('~/features/events/api', () => ({ fetchEventPage: async () => ({ data: [], total: 0 }) }))
vi.mock('~/features/tasks/api', () => ({ fetchTaskPage: async () => ({ data: [], total: 0 }) }))
vi.mock('~/features/feed/api', () => ({ loadPostPage: async () => ({ posts: [] }) }))

import { loadExchangeData } from './ExchangePage'

it('摊位栏：示例摊位更便宜也排在真实摊位后面', async () => {
  const page = await loadExchangeData()
  expect(page.stalls.error).toBe('')
  expect(page.stalls.items.map((entry) => [entry.title, entry.sample])).toEqual([
    ['一篮当季蔬菜', false],
    ['茶位一小时', true],
  ])
})
