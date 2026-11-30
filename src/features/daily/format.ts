// 日报日期工具：`$date` 形如 2026-11-27，按浏览器本地时区解析；显示用「11月27日」「11月 周五」。

export const DAILY_DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const WEEKDAYS = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六']
const WEEKDAYS_SHORT = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']

export type DailyDate = { year: number; month: number; day: number; weekday: string; weekdayShort: string }

/** 解析 YYYY-MM-DD；格式不对或不是真实日期（2026-02-30）返回 null。 */
export function parseDailyDate(value: string): DailyDate | null {
  const match = DAILY_DATE_RE.exec(value)
  if (!match) return null
  const [year, month, day] = [Number(value.slice(0, 4)), Number(value.slice(5, 7)), Number(value.slice(8, 10))]
  const date = new Date(year, month - 1, day)
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null
  return { year, month, day, weekday: WEEKDAYS[date.getDay()], weekdayShort: WEEKDAYS_SHORT[date.getDay()] }
}

/** 「11月27日」 */
export function shortDate(value: string): string {
  const date = parseDailyDate(value)
  return date ? `${date.month}月${date.day}日` : value
}

/** 日期印下面一行：「11月 周五」 */
export function stampLabel(value: string): string {
  const date = parseDailyDate(value)
  return date ? `${date.month}月 ${date.weekdayShort}` : value
}

/** 「今日乡建」标题行右侧的今天：「11月28日 周六」 */
export function todayLabel(now = new Date()): string {
  return `${now.getMonth() + 1}月${now.getDate()}日 ${WEEKDAYS_SHORT[now.getDay()]}`
}

/** 上一期 / 下一期 = 日期列表里比当前小 / 大的最近一份（日报不是天天有）。列表按日期升序或降序都行。 */
export function neighborDates(dates: string[], current: string): { prev: string | null; next: string | null } {
  const sorted = [...dates].sort()
  const index = sorted.indexOf(current)
  if (index === -1) {
    // 这一天没有日报：翻页按钮照常给相邻的两期
    const before = sorted.filter((date) => date < current)
    const after = sorted.filter((date) => date > current)
    return { prev: before.at(-1) ?? null, next: after[0] ?? null }
  }
  return { prev: sorted[index - 1] ?? null, next: sorted[index + 1] ?? null }
}

/** 最新一期 = 日期最大、且 empty !== true 的那一份；全是空的就取日期最大的一份。 */
export function latestDailyDate(days: { date: string; empty: boolean }[]): string | null {
  if (!days.length) return null
  const sorted = [...days].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
  return (sorted.find((day) => !day.empty) ?? sorted[0]).date
}

/** 引用条第一行的文字部分（稻米数额由组件另用 xj-grain-amount 渲染）：活动「活动 · 报名」、任务「任务 · 奖励 /人」、谢谢卡「谢谢卡 · 事由」、帖子「帖子」。 */
export function refHeadline(type: 'event' | 'task' | 'thanks' | 'post', per?: string, first?: string): string {
  if (type === 'event') return '活动 · 报名'
  if (type === 'task') return `任务 · 奖励${per ? ` /${per}` : ''}`
  if (type === 'thanks') return `谢谢卡 · ${first ?? ''}`
  return '帖子'
}

export const amountText = (amount: number) => amount.toLocaleString('en-US')
