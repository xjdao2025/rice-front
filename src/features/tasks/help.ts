import { createServerFn } from '@tanstack/react-start'

import helpJson from '~/content/help.json'

// 任务页「求助」数据：只读 JSON（src/content/help.json），打包进产物。现在是示例数据，正式数据由节点自己发布或由后端接口提供。

export type HelpDraft = { title: string; description: string; requirement: string; capacity: number; rewardAmount: number; deadline: string; contact: string }
export type HelpItem = {
  id: string
  sample: boolean
  group: string
  speaker: string
  handle: string
  at: string
  ask: string
  evidence: string[]
  draft: HelpDraft
  state: 'open'
}

// JSON 导入的字面量会被放宽成 string，这里按上面声明的类型收窄
const helpItems = helpJson.items as HelpItem[]

export function loadHelp(): HelpItem[] {
  return helpItems
}

export const getHelp = createServerFn({ method: 'POST' }).handler(() => loadHelp())
