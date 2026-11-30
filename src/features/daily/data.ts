import day1031 from '~/content/daily/2026-10-31.json'
import day1127 from '~/content/daily/2026-11-27.json'

// 日报数据：只读 JSON（src/content/daily/），打包进产物。新增一天：把文件放进 src/content/daily/ 并在 dailyFiles 加一行。
// 现在是示例数据，正式数据由节点自己发布或由后端接口提供。

export type DailyRef = {
  type: 'event' | 'task' | 'thanks' | 'post'
  id: string
  amount?: number
  per?: string
  meta: string[]
  closed?: '已取消' | '已结束'
  from?: string
  to?: string
  author?: string
  /** 示例引用：活动 / 任务 / 帖子不链到线上详情页；谢谢卡照常链到 /thanks 上的示例卡 */
  sample?: boolean
}
export type DailySegment = { node: { id?: string; name: string }; items: { text: string; ref?: DailyRef }[]; chats: string[] }
export type DailyRefLink = { id: string; title: string; segment: string }
export type Daily = {
  date: string
  sample?: boolean
  empty: boolean
  nodes: number
  empty_text?: string
  headline?: string
  stats?: { active_nodes: number; total: number }
  counts: { segments: number; items: number }
  ledger?: { label: string; value: number; of?: number }[]
  overview: { intro: string; list?: string[]; outro?: string }
  share_text: string
  segments: DailySegment[]
  refs: { events: DailyRefLink[]; tasks: DailyRefLink[]; thanks: DailyRefLink[] }
}

// JSON 导入的字面量会被放宽成 string，这里按上面声明的类型收窄
const dailyFiles: Record<string, Daily> = { '2026-10-31': day1031 as Daily, '2026-11-27': day1127 as Daily }

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

export function loadDailyDates(): string[] {
  return Object.keys(dailyFiles).sort().reverse()
}

export function loadDaily(date: string): Daily | null {
  return DATE_RE.test(date) ? dailyFiles[date] ?? null : null
}
