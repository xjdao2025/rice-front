import { useEffect, useState, useSyncExternalStore } from 'react'

import { loadThanks, type ThanksCard } from './data'

// 谢谢卡是唯一有本地状态的页面。确认 / 改 / 删 / 已送稻米 / 认人都存在浏览器
// localStorage 的 `xjdao.thanks.v1` 里，结构 `{ [卡 id]: { state, action, deleted, sent, handle, created } }`，
// 只存与 JSON 不同的部分；合并 = JSON 卡 + 本地覆盖 + 本地新建 − 本地删除。

export const THANKS_STORAGE_KEY = 'xjdao.thanks.v1'
/** 数据里没有消息时间，用文件日期。 */
export const THANKS_FALLBACK_DATE = '2026-11-24'
export const ACTION_MAX = 30

export type ThanksState = 'pending' | 'confirmed'
/** 本地新建的卡要整张存下来，JSON 里没有它。 */
export type CreatedCard = { from: string; to: string; impact: string | null; sample: boolean; fromHelp: string | null; at: string }
export type LocalEntry = {
  state?: ThanksState
  action?: string
  deleted?: boolean
  sent?: boolean
  /** 认人结果：帮忙的人对应的官网 handle。同一昵称的所有卡一起写。 */
  handle?: string | null
  created?: CreatedCard
}
export type LocalState = Record<string, LocalEntry>

/** 合并后给页面用的卡：JSON 字段 + 本地时间 + 来源标记。 */
export type ThanksView = ThanksCard & { at: string; fromHelp: string | null; created: boolean; deleted: boolean }

const NO_CARDS: ThanksView[] = []
let base: ThanksCard[] = loadThanks()
let local: LocalState = readLocal()
let storageOk = true
let listeners = new Set<() => void>()
let snapshot: ThanksSnapshot = compute()

/** cards：合并后的列表（不含已删）；ordered：连已删的一起，保持原顺序，给「已删除 · 撤销」细条定位用。 */
export type ThanksSnapshot = { cards: ThanksView[]; ordered: ThanksView[]; storageOk: boolean }

function readLocal(): LocalState {
  try {
    const raw = typeof localStorage === 'undefined' ? null : localStorage.getItem(THANKS_STORAGE_KEY)
    if (!raw) return {}
    const parsed: unknown = JSON.parse(raw)
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as LocalState) : {}
  } catch {
    storageOk = false
    return {}
  }
}

function writeLocal(next: LocalState) {
  local = next
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(THANKS_STORAGE_KEY, JSON.stringify(next))
    storageOk = true
  } catch {
    storageOk = false
  }
}

function patch(id: string, changes: LocalEntry) {
  writeLocal({ ...local, [id]: { ...local[id], ...changes } })
  emit()
}

export function mergeThanks(cards: ThanksCard[], overrides: LocalState): ThanksView[] {
  return mergeOrdered(cards, overrides).filter((card) => !card.deleted)
}

export function mergeOrdered(cards: ThanksCard[], overrides: LocalState): ThanksView[] {
  const merged = cards.map((card): ThanksView => {
    const entry = overrides[card.id]
    return {
      ...card,
      state: entry?.state ?? card.state,
      action: entry?.action ?? card.action,
      sent: card.sent || !!entry?.sent,
      helper_handle: entry?.handle !== undefined ? entry.handle : card.helper_handle,
      at: THANKS_FALLBACK_DATE,
      fromHelp: null,
      created: false,
      deleted: !!entry?.deleted,
    }
  })
  const created = Object.entries(overrides).flatMap(([id, entry]): ThanksView[] => {
    if (!entry.created) return []
    const data = entry.created
    return [{
      id, sample: data.sample, group: '', from: data.from, to: data.to,
      helper_handle: entry.handle ?? null,
      action: entry.action ?? '', evidence: [], impact: data.impact,
      state: entry.state ?? 'pending', sent: !!entry.sent,
      at: data.at, fromHelp: data.fromHelp, created: true,
      deleted: !!entry.deleted,
    }]
  })
  return [...created, ...merged]
}

function compute(): ThanksSnapshot {
  const ordered = mergeOrdered(base, local)
  return { cards: ordered.filter((card) => !card.deleted), ordered, storageOk }
}

function emit() {
  snapshot = compute()
  for (const listener of listeners) listener()
}

export const thanksStore = {
  getSnapshot: () => snapshot,
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => { listeners.delete(listener) }
  },
  /** 清掉本地状态（测试用）。 */
  resetLocal() { writeLocal({}); emit() },
  /** JSON 卡（路由 loader 或同步读取）。渲染期调用不通知，订阅方在本次渲染里就能拿到新快照。 */
  setBase(cards: ThanksCard[], notify = true) {
    if (cards === base) return
    base = cards
    if (notify) emit()
    else snapshot = compute()
  },
  confirm(id: string) { patch(id, { state: 'confirmed' }) },
  /** 改一句：只改本地的 action，原 JSON 不动。 */
  edit(id: string, action: string) { patch(id, { action }) },
  remove(id: string) { patch(id, { deleted: true }) },
  restore(id: string) { patch(id, { deleted: false }) },
  markSent(id: string) { patch(id, { sent: true, state: 'confirmed' }) },
  /** 认人：同一昵称的所有卡一起对上。 */
  resolveHandle(name: string, handle: string) {
    const next = { ...local }
    for (const card of base) if (card.from === name) next[card.id] = { ...next[card.id], handle }
    for (const [id, entry] of Object.entries(local)) if (entry.created?.from === name) next[id] = { ...entry, handle }
    writeLocal(next)
    emit()
  },
  add(input: { from: string; to: string; action: string; impact: string | null; sample: boolean; fromHelp: string | null; handle?: string | null }): string {
    const id = `local-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
    patch(id, {
      state: 'pending', handle: input.handle ?? null,
      created: { from: input.from, to: input.to, impact: input.impact, sample: input.sample, fromHelp: input.fromHelp, at: new Date().toISOString() },
    })
    return id
  },
}

/** 页面用：传路由 loader 给的 JSON 卡（稳定引用）做底，订阅合并后的列表；不传就用同步读的 JSON。 */
export function useThanksStore(initialCards?: ThanksCard[]) {
  const [first] = useState(initialCards)
  useState(() => { if (first) thanksStore.setBase(first, false); return null })
  useEffect(() => { if (initialCards) thanksStore.setBase(initialCards) }, [initialCards])
  return useSyncExternalStore(thanksStore.subscribe, thanksStore.getSnapshot, thanksStore.getSnapshot)
}

/** 首页「今日乡建」的谢谢卡数：合并后的条数，含示例。 */
export function useThanksCount(): number {
  return useThanksStore().cards.length
}

/** 列表按日期 · 群名分组；本地新建的卡没有群名，归到「今天」。 */
export function groupThanks(cards: ThanksView[]): { key: string; label: string; group: string; cards: ThanksView[] }[] {
  const groups: { key: string; label: string; group: string; cards: ThanksView[] }[] = []
  for (const card of cards) {
    const label = card.created ? '今天' : cardDate(card.at)
    const group = card.created ? '我记的' : card.group
    const key = `${label}|${group}`
    const last = groups[groups.length - 1]
    if (last && last.key === key) last.cards.push(card)
    else groups.push({ key, label, group, cards: [card] })
  }
  return groups
}

/** 「11月24日」：本地新建的卡带 ISO 时间，JSON 卡是文件日期。 */
export function cardDate(at: string): string {
  const date = new Date(at)
  if (!Number.isFinite(date.getTime())) return at
  return `${date.getMonth() + 1}月${date.getDate()}日`
}

/** 相对时间：刚才 / 今天 18:02 / 昨天 / N 天前 / 11月17日。 */
export function relativeTime(at: string, now = new Date()): string {
  const date = new Date(at)
  if (!Number.isFinite(date.getTime())) return ''
  const startOfDay = (value: Date) => new Date(value.getFullYear(), value.getMonth(), value.getDate()).getTime()
  const diffDays = Math.round((startOfDay(now) - startOfDay(date)) / 86_400_000)
  const time = `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
  if (diffDays === 0) return now.getTime() - date.getTime() < 3_600_000 ? '刚才' : `今天 ${time}`
  if (diffDays === 1) return '昨天'
  if (diffDays > 1 && diffDays < 7) return `${diffDays} 天前`
  return cardDate(at)
}

/** evidence 是「昵称: 原话」，按第一个「: 」拆。 */
export function splitEvidence(line: string): { who: string; text: string } {
  const index = line.indexOf(': ')
  return index === -1 ? { who: '', text: line } : { who: line.slice(0, index), text: line.slice(index + 2) }
}

/** 「只说谢谢」复制的内容。 */
export function thanksText(card: Pick<ThanksCard, 'from' | 'action'>): string {
  const text = `谢谢你，${card.from}。${card.action}。`
  return Array.from(text).length > 60 ? `${Array.from(text).slice(0, 59).join('')}…` : text
}

/** 已确认分段末尾「复制到群里」的文本：本周确认的卡写成一段话。 */
export function buildSummary(cards: ThanksView[]): string {
  const lines = cards.filter((card) => card.state === 'confirmed').map((card) => `· ${card.from} 帮了 ${card.to}：${card.action}`)
  return lines.length ? `这周确认的 ${lines.length} 张谢谢：\n${lines.join('\n')}` : ''
}
