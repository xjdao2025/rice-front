// 善意接力：类型 + 派生字段 + 复制文案，纯函数、无副作用。

export type RelayStep = {
  at: string
  from: { name: string; node: string }
  to: { name: string; node: string }
  what: string
  amount: number | null
  source: 'grains' | 'help' | 'thanks'
}

export type Relay = {
  id: string
  sample: boolean
  title: string
  origin: string
  steps: RelayStep[]
}

export type RelayStats = { legs: number; nodes: number; days: number; lastAt: string }

const DAY_MS = 86400000

/** 派生字段：nodes = from/to 节点名去重数，days = 末棒 − 首棒 + 1，lastAt = 末棒日期。 */
export function relayStats(relay: Relay): RelayStats {
  const nodes = new Set(relay.steps.flatMap((step) => [step.from.node, step.to.node]))
  const first = relay.steps[0].at
  const last = relay.steps[relay.steps.length - 1].at
  const days = Math.round((Date.parse(last) - Date.parse(first)) / DAY_MS) + 1
  return { legs: relay.steps.length, nodes: nodes.size, days, lastAt: last }
}

/** 链详情「复制到微信群」：5 行，首行带「（示例）」、名字链、账目、一句号召、链接。 */
export function relayShareText(relay: Relay): string {
  const { legs, nodes, days } = relayStats(relay)
  const names = [relay.steps[0].from.name, ...relay.steps.map((step) => step.to.name)]
  return [
    `「${relay.title}」${relay.sample ? '（示例）' : ''}`,
    names.join(' → '),
    `${legs} 棒 · ${nodes} 个节点 · ${days} 天`,
    '收到的好意，传给下一个人。',
    `xjdao.xyz/relay/${relay.id}`,
  ].join('\n')
}
