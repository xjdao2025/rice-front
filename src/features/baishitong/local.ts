import { useSyncExternalStore } from 'react'

import type { Tip } from './data'

// 本机状态：模块级内存，不是 localStorage。切页面还在（模块不卸载），刷新复原（模块重载）。
// 「贴文章」收进来的卡和点过的「有用」都只在当前页面会话里，正式发布要等后端接口。

let localTips: Tip[] = []
let usefulIds = new Set<string>()
const listeners = new Set<() => void>()

const snapshot = (): { tips: Tip[]; useful: Set<string> } => ({ tips: localTips, useful: usefulIds })

function emit() {
  for (const listener of listeners) listener()
}

export const baishitongStore = {
  getSnapshot: snapshot,
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => { listeners.delete(listener) }
  },
  /** 收进百事通后把新卡插到最前。 */
  addTip(tip: Tip) {
    localTips = [tip, ...localTips]
    emit()
  },
  hasUseful(id: string) {
    return usefulIds.has(id)
  },
  toggleUseful(id: string) {
    const next = new Set(usefulIds)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    usefulIds = next
    emit()
  },
  getTip(id: string) {
    return localTips.find((tip) => tip.id === id) ?? null
  },
  /** 测试用。 */
  reset() {
    localTips = []
    usefulIds = new Set()
    emit()
  },
}

/** 内存新增的卡（「贴文章」收进来的），最新在前。 */
export function useLocalTips(): Tip[] {
  return useSyncExternalStore(baishitongStore.subscribe, () => baishitongStore.getSnapshot().tips)
}

/** 点过「有用」的卡 id。 */
export function useLocalUseful(): Set<string> {
  return useSyncExternalStore(baishitongStore.subscribe, () => baishitongStore.getSnapshot().useful)
}

/** 卡上「分享人 · 时间」的时间：本地新卡空串显示「刚刚」，JSON 卡按 created_at 算 N 天前。 */
export function tipTime(createdAt: string): string {
  if (!createdAt) return '刚刚'
  const date = new Date(`${createdAt}T00:00:00+08:00`)
  if (!Number.isFinite(date.getTime())) return createdAt
  const startOfDay = (value: Date) => new Date(value.getFullYear(), value.getMonth(), value.getDate()).getTime()
  const diff = Math.round((startOfDay(new Date()) - startOfDay(date)) / 86_400_000)
  if (diff <= 0) return '今天'
  if (diff === 1) return '1 天前'
  if (diff < 7) return `${diff} 天前`
  const weeks = Math.round(diff / 7)
  return weeks === 1 ? '1 周前' : `${weeks} 周前`
}
