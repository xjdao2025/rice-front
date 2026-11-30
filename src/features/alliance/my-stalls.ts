import { useEffect, useState } from 'react'

import type { ExchangeItem } from './ExchangePage'

// 布置我的摊位：自己的摊位先存在这台手机的 localStorage 里，按登录账号（did）分键。
// 别人看不到、清缓存就没了；以后接后端时只改这里的读写函数，页面不用动。

export type StallCategory = 'craft' | 'course' | 'service' | 'farm' | 'other'

export type MyStall = {
  /** `s-` + 时间戳。 */
  id: string
  /** 摊位名：卡片 meta 一行只显示它。 */
  stall: string
  /** 我能提供什么：卡片标题。 */
  title: string
  /** 一句话介绍：卡片 note，空串表示没填。 */
  intro: string
  /** 整数稻米；null = 面议（PriceTag 已支持 null →「价格面议」）。 */
  price: number | null
  category: StallCategory
  contact: string
  createdAt: string
}

/** 表单交上来的部分：id 与创建时间由 useMyStalls().add() 补。 */
export type MyStallDraft = Omit<MyStall, 'id' | 'createdAt'>

/** 并入摊位栏的条目：多带 mine 与 category，ExchangePage 用它出「我的」卡。 */
export type MyStallItem = ExchangeItem & { mine: true; category: StallCategory }

export const MY_STALLS_MAX = 10
export const MY_STALLS_KEY_PREFIX = 'xj-my-stalls:v1:'
export const STALL_CATEGORIES: readonly StallCategory[] = ['craft', 'course', 'service', 'farm', 'other']

const PRICE_MIN = 1
const PRICE_MAX = 99999

export function myStallsKey(did: string): string {
  return `${MY_STALLS_KEY_PREFIX}${did}`
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** 手改过的 localStorage 里可能混进别的形状：不认识的条目直接丢掉，不报错。 */
export function isMyStall(value: unknown): value is MyStall {
  if (!isRecord(value)) return false
  return typeof value.id === 'string'
    && typeof value.stall === 'string'
    && typeof value.title === 'string'
    && typeof value.intro === 'string'
    && (value.price === null || typeof value.price === 'number')
    && typeof value.category === 'string'
    && (STALL_CATEGORIES as readonly string[]).includes(value.category)
    && typeof value.contact === 'string'
    && typeof value.createdAt === 'string'
}

/** 只在浏览器里读；读不出、解析失败、不是数组都当空数组。 */
export function readMyStalls(did: string): MyStall[] {
  if (typeof localStorage === 'undefined') return []
  try {
    const raw = localStorage.getItem(myStallsKey(did))
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.filter(isMyStall).slice(0, MY_STALLS_MAX) : []
  } catch {
    return []
  }
}

/** 写入并截到上限；localStorage 不可用（无痕模式）时返回 false。 */
export function writeMyStalls(did: string, list: MyStall[]): boolean {
  try {
    if (typeof localStorage === 'undefined') return false
    localStorage.setItem(myStallsKey(did), JSON.stringify(list.slice(0, MY_STALLS_MAX)))
    return true
  } catch {
    return false
  }
}

/** 表单能不能提交：摊位名、我能提供什么去空格后非空；价格是 1–99999 的整数，或面议（null）。 */
export function isStallDraftValid(draft: Pick<MyStallDraft, 'stall' | 'title' | 'price'>): boolean {
  if (!draft.stall.trim() || !draft.title.trim()) return false
  if (draft.price == null) return true
  return Number.isInteger(draft.price) && draft.price >= PRICE_MIN && draft.price <= PRICE_MAX
}

/** MyStall → 摊位栏条目：meta 只有摊位名（表单没有分类，不做「· 其他」），条目不可点。 */
export function myStallExchangeItem(stall: MyStall): MyStallItem {
  return {
    id: stall.id,
    title: stall.title,
    meta: stall.stall,
    price: stall.price,
    cover: '',
    note: stall.intro,
    sample: false,
    target: null,
    mine: true,
    category: stall.category,
  }
}

export type MyStallsState = {
  stalls: MyStall[]
  /** 新摆的放最前；写不进去（无痕模式）返回 null，调用方弹错误 toast、不关弹层。 */
  add: (draft: MyStallDraft) => MyStall | null
  remove: (id: string) => void
}

export function useMyStalls(did: string | null): MyStallsState {
  const [stalls, setStalls] = useState<MyStall[]>([])
  // ExchangePage 是服务端渲染的：首屏先只有示例摊位，useEffect 里读到 localStorage 后再并入。
  useEffect(() => { setStalls(did ? readMyStalls(did) : []) }, [did])

  const add = (draft: MyStallDraft): MyStall | null => {
    if (!did) return null
    const stall: MyStall = { ...draft, id: `s-${Date.now()}`, createdAt: new Date().toISOString() }
    const next = [stall, ...stalls].slice(0, MY_STALLS_MAX)
    if (!writeMyStalls(did, next)) return null
    setStalls(next)
    return stall
  }

  const remove = (id: string) => {
    if (!did) return
    const next = stalls.filter((stall) => stall.id !== id)
    if (writeMyStalls(did, next)) setStalls(next)
  }

  return { stalls, add, remove }
}
