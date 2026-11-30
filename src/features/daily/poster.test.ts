import { expect, it } from 'vitest'

import type { Daily, DailyRef, DailySegment } from './data'
import { clampLines, isWeChatUA, posterFileName, posterQrUrl, posterRefLine, posterSegments, wrapText } from './poster'

// 单测不跑真 canvas：measure 用「每个字符 1 宽」的假函数。
const measure = (text: string) => Array.from(text).length

it('按宽度断行，中文逐字、数字和英文不拆开', () => {
  expect(wrapText('云南今天开大会', 3, measure)).toEqual(['云南今', '天开大', '会'])
  expect(wrapText('报名到 11-29 16:30', 6, measure)).toEqual(['报名到 ', '11-29 ', '16:30'])
  expect(wrapText('', 6, measure)).toEqual([])
})

it('标点不落行首（悬挂），左括号不留在行尾', () => {
  // 逗号超宽也接在行末，不单独起一行
  expect(wrapText('一二三四五，六', 5, measure)).toEqual(['一二三四五，', '六'])
  // 左括号留在行尾就挪到下一行开头
  expect(wrapText('一二三四（五六', 5, measure)).toEqual(['一二三四', '（五六'])
})

it('比整行还长的单块退回按字符切', () => {
  expect(wrapText('abcdefgh', 3, measure)).toEqual(['abc', 'def', 'gh'])
})

it('clampLines 只留前 N 行，末尾补省略号并删字到放得下', () => {
  const lines = ['一二三四五', '六七八九十', '多']
  expect(clampLines(lines, 4, 5, measure)).toEqual(lines)
  expect(clampLines(lines, 2, 5, measure)).toEqual(['一二三四五', '六七八九…'])
})

it('长图文件名和二维码地址', () => {
  expect(posterFileName('2026-11-27')).toBe('乡建日报-2026-11-27.png')
  expect(posterFileName(' 2026/11/27 ')).toBe('乡建日报-2026-11-27.png')
  // 先指正式站首页：/daily/<日期> 在正式站还没部署
  expect(posterQrUrl()).toBe('https://xjdao.xyz/')
})

// ---------- 段落取数 / 引用行 / 微信 UA ----------

const item = (text: string, ref?: DailyRef) => (ref ? { text, ref } : { text })
const segment = (name: string, items: { text: string; ref?: DailyRef }[], chats: string[], id?: string): DailySegment =>
  ({ node: id ? { id, name } : { name }, items, chats })
const segmentsOf = (segments: DailySegment[]) => posterSegments({ segments } as Pick<Daily, 'segments'>)
const chatTexts = (blocks: ReturnType<typeof segmentsOf>['segments'][number]['blocks']) =>
  blocks.map((block) => (block.kind === 'chat' ? block.text : null)).filter((text): text is string => text !== null)

it('段落先放 items、chats 补满 4 条，超出记「还有 N 条」', () => {
  const { segments, moreSegments } = segmentsOf([
    segment('云南云丰耕乡', [item('一'), item('二')], ['甲', '乙', '丙', '丁'], 'n1'),
  ])
  expect(segments[0].blocks.map((block) => block.kind)).toEqual(['item', 'item', 'chat', 'chat'])
  expect(chatTexts(segments[0].blocks)).toEqual(['甲', '乙'])
  expect(segments[0].more).toBe(2)
  expect(segments[0].chatHead).toBe(true)
  expect(segments[0].foot).toBe(false)
  expect(moreSegments).toBe(0)
})

it('items 超过 4 条时只画前 4 条，不再画 chats', () => {
  const { segments } = segmentsOf([
    segment('节点', [item('1'), item('2'), item('3'), item('4'), item('5')], ['甲'], 'n1'),
  ])
  expect(segments[0].blocks.every((block) => block.kind === 'item')).toBe(true)
  expect(segments[0].blocks).toHaveLength(4)
  expect(segments[0].more).toBe(2)
  expect(segments[0].chatHead).toBe(false)
  expect(segments[0].foot).toBe(false)
})

it('空节点：有 node.id 且没有群消息和溢出行才画「今天没有群消息」', () => {
  const [withId, noId] = segmentsOf([
    segment('云南云丰耕乡', [item('一'), item('二')], [], 'n1'),
    segment('互助群', [item('一'), item('二')], [], undefined),
  ]).segments
  expect(withId.foot).toBe(true)
  expect(noId.foot).toBe(false)
  // 有群消息或有溢出行时不加脚注
  const [hasChats, hasMore] = segmentsOf([
    segment('有群消息', [item('一')], ['甲'], 'n1'),
    segment('有溢出', [item('1'), item('2'), item('3'), item('4'), item('5')], [], 'n2'),
  ]).segments
  expect(hasChats.foot).toBe(false)
  expect(hasMore.foot).toBe(false)
})

it('最多画前 8 段，剩下的节点进兜底卡；序号两位补零', () => {
  const many = Array.from({ length: 10 }, (_, index) => segment(`节点${index + 1}`, [item('一')], [], `n${index + 1}`))
  const { segments, moreSegments } = segmentsOf(many)
  expect(segments).toHaveLength(8)
  expect(segments.map((one) => one.no)).toEqual(['01', '02', '03', '04', '05', '06', '07', '08'])
  expect(moreSegments).toBe(2)
})

it('引用行：活动 / 任务 / 谢谢卡 / 帖子，已取消前置并整行弱色', () => {
  expect(posterRefLine({ type: 'event', id: 'e', amount: 4000, meta: ['150 个名额', '云南大理'] }))
    .toEqual({ ref: '活动 · 报名 4,000 稻米 · 150 个名额 · 云南大理', amount: '4,000 稻米', closed: false })
  expect(posterRefLine({ type: 'task', id: 't', amount: 200, per: '人', meta: ['74 个名额'] }))
    .toEqual({ ref: '任务 · 奖励 200 稻米/人 · 74 个名额', amount: '200 稻米/人', closed: false })
  // 谢谢卡不再拼 meta：日报页标题本身就是那条事由
  expect(posterRefLine({ type: 'thanks', id: 'c', from: '阿麦', to: '小禾', meta: ['借出微耕机'] }))
    .toEqual({ ref: '谢谢卡 · 阿麦 帮了 小禾', amount: null, closed: false })
  expect(posterRefLine({ type: 'post', id: 'p', author: '阿禾', meta: ['图片'] }))
    .toEqual({ ref: '帖子 · 阿禾 · 图片', amount: null, closed: false })
  expect(posterRefLine({ type: 'event', id: 'e', amount: 100, meta: [], closed: '已取消' }))
    .toEqual({ ref: '已取消 · 活动 · 报名 100 稻米', amount: '100 稻米', closed: true })
  expect(posterRefLine(undefined)).toEqual({ ref: null, amount: null, closed: false })
})

it('微信内置浏览器 UA 判定', () => {
  expect(isWeChatUA('Mozilla/5.0 (iPhone) AppleWebKit/605 Mobile MicroMessenger/8.0.49')).toBe(true)
  expect(isWeChatUA('Mozilla/5.0 (iPhone) AppleWebKit/605 Version/17.0 Mobile Safari/604.1')).toBe(false)
  expect(isWeChatUA('micromessenger')).toBe(true)
})
