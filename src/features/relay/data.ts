import { createServerFn } from '@tanstack/react-start'

import relayJson from '~/content/relay.json'
import { object, text } from '~/lib/validation'

import { relayStats, type Relay } from './relay'

// 善意接力的数据：读 src/content/relay.json（目前全是示例），只读。

const relays = relayJson.relays as Relay[]

export function loadRelays(): Relay[] {
  return relays
}

export function loadRelay(id: string): Relay | null {
  return relays.find((relay) => relay.id === id) ?? null
}

/** 按最后一棒日期倒序。 */
export const listRelays = createServerFn({ method: 'POST' }).handler(() =>
  [...loadRelays()].sort((a, b) => relayStats(b).lastAt.localeCompare(relayStats(a).lastAt)))

export const getRelay = createServerFn({ method: 'POST' })
  .validator(object({ id: text(64, 1) }))
  .handler(({ data }) => loadRelay(data.id))
