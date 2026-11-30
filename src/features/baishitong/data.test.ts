import { expect, it } from 'vitest'

import { loadTips, loadToolboxJson } from './data'
import { draftFromArticle } from './match'

it('经验卡都来自公开资料：有出处链接，挂真实节点', () => {
  const tips = loadTips()
  expect(tips.length).toBeGreaterThan(0)
  for (const tip of tips) {
    expect(tip.sample).toBe(false)
    expect(tip.source?.url).toMatch(/^\/(tasks|events|nodes)\//)
    expect(tip.node.id).toBeTruthy()
  }
})

it('工具箱作品：每个都有公开报道或可打开的链接，不指向站内页面', () => {
  for (const work of loadToolboxJson().works) {
    expect(work.report || work.links.length).toBeTruthy()
    expect(work.links.every((link) => link.url.startsWith('https://'))).toBe(true)
  }
})

it('贴文章整理成草稿：标题截 24 字，正文前 3 句当做法，没选节点写「个人分享」', () => {
  const draft = draftFromArticle({ title: '市集碰上下雨天，我们是这样办的', body: '提前三天看天气。借村里的大屋当备用场地。摊位号贴在地上。最后发一张摊位图。' })
  expect(draft.question).toBe('市集碰上下雨天，我们是这样办的')
  expect(draft.steps).toEqual(['提前三天看天气', '借村里的大屋当备用场地', '摊位号贴在地上'])
  expect(draft.node).toEqual({ id: null, name: '个人分享' })
  expect(draft.sample).toBe(true)
})
