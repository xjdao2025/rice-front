import { createServerFn } from '@tanstack/react-start'

import thanksJson from '~/content/thanks.json'

// 谢谢卡数据：只读 JSON（src/content/thanks.json），打包进产物。现在是示例数据，正式数据由节点自己发布或由后端接口提供。

export type ThanksCard = {
  id: string
  sample: boolean
  group: string
  from: string
  to: string
  helper_handle: string | null
  action: string
  evidence: string[]
  impact: string | null
  state: 'pending' | 'confirmed'
  sent: boolean
}

// JSON 导入的字面量会被放宽成 string，这里按上面声明的类型收窄
const thanksCards = thanksJson.cards as ThanksCard[]

export function loadThanks(): ThanksCard[] {
  return thanksCards
}

export const getThanks = createServerFn({ method: 'POST' }).handler(() => loadThanks())
