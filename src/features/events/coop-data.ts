import { createServerFn } from '@tanstack/react-start'

import coopJson from '~/content/coop.json'
import { object, text } from '~/lib/validation'

// 共创活动数据：先读打包进来的 content/coop.json（只读）。以后有后端接口时换掉这里的实现即可。

export type CoopPledge = { name: string; handle: string; amount: number; state: 'confirmed' | 'pending' | 'to_send' }
export type CoopEvent = {
  id: string
  sample: boolean
  title: string
  when: string
  where: string
  description: string
  target: number
  host: { name: string; handle: string }
  payee: { name: string; handle: string }
  pledges: CoopPledge[]
  uses: { item: string; amount: number }[]
}

const coopEvents = coopJson.events as CoopEvent[]

export function loadCoop(): CoopEvent[] {
  return coopEvents
}

export function loadCoopEvent(id: string): CoopEvent | null {
  return coopEvents.find((event) => event.id === id) ?? null
}

export const listCoop = createServerFn({ method: 'POST' }).handler(() => loadCoop())

export const getCoop = createServerFn({ method: 'POST' })
  .validator(object({ id: text(64, 1) }))
  .handler(({ data }) => loadCoopEvent(data.id))
