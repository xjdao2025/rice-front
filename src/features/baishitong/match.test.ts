import { expect, it } from 'vitest'

import type { Tip } from './data'
import { matchTips } from './match'

const tip = (overrides: Partial<Tip> & { id: string }): Tip => ({
  sample: false, question: '怎么收', category: '社群', tags: ['摊位费'], steps: [], fit: '',
  node: { id: null, name: '示例节点' }, author: { name: '阿岩', handle: 'ayan' }, useful: 1,
  created_at: '2026-11-01T00:00:00.000Z', ...overrides,
})

it('搜索结果：分数一样时真实经验排在示例经验前面', () => {
  const { list } = matchTips('摊位费', [
    tip({ id: 'sample-1', sample: true, useful: 99 }),
    tip({ id: 'real-1', useful: 1 }),
  ])
  expect(list.map((entry) => entry.t.id)).toEqual(['real-1', 'sample-1'])
})
