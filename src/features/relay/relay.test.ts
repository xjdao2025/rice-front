import { expect, it } from 'vitest'

import { loadRelays } from './data'
import { relayShareText, relayStats } from './relay'

it('接力链派生字段：棒数、经过节点数（去重）、首末棒间隔天数', () => {
  const relay = loadRelays().find((entry) => entry.id === 'r-sample-rice')!
  expect(relayStats(relay)).toEqual({ legs: 5, nodes: 3, days: 10, lastAt: '2026-11-26' })
})

it('复制到微信群：示例链首行带「（示例）」，第二行是名字链', () => {
  const relay = loadRelays().find((entry) => entry.id === 'r-sample-spawn')!
  const lines = relayShareText(relay).split('\n')
  expect(lines[0]).toBe('「一包菌种」（示例）')
  expect(lines[1]).toBe('菜农 → 新来的会员 → 菜农')
  expect(lines).toHaveLength(5)
})

it('接力数据目前全是示例', () => {
  expect(loadRelays().every((entry) => entry.sample)).toBe(true)
})
