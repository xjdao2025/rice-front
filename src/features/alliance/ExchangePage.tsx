import { EmptyState } from '@astryxdesign/core/EmptyState'
import { createServerFn } from '@tanstack/react-start'
import { Link } from '@tanstack/react-router'
import { CalendarDays, ChevronRight, CloudOff, Gift, HandHelping, Info, MapPin, Plus, Store, Wheat, type LucideIcon } from 'lucide-react'
import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type Ref } from 'react'

import { PriceTag } from '~/components/PriceTag'
import { SampleTag } from '~/components/SampleTag'
import { useToast } from '~/components/Toast'
import { fetchEventPage, type RiceEvent } from '~/features/events/api'
import { loadPostPage } from '~/features/feed/api'
import { fetchTaskPage } from '~/features/tasks/api'
import type { RiceTask } from '~/features/tasks/types'
import { attachmentImages } from '~/lib/attachments'
import { beijingDateTimeValue } from '~/lib/date-time'
import { authorDisplayName } from '~/lib/format'
import type { PostView } from '~/lib/models'
import { NodeCard } from '~/features/market/NodeCard'
import { marketNodes, nodeNeedCount, regionChips, regionOf } from '~/features/market/profile'
import { loadVendors, type Vendor } from '~/features/market/vendors'
import '~/features/market/market.css'
import { useStoredSession } from '~/features/session/session'

import { MyStallCard } from './MyStallCard'
import { MyStallSheet } from './MyStallSheet'
import { MY_STALLS_MAX, myStallExchangeItem, useMyStalls, type MyStallDraft } from './my-stalls'

// 乡建市集（稻米能换什么）：节点栏读 nodes-profile.json；活动 / 商品 / 任务走线上真实数据，摊位读 vendors.json。
// 四栏互相独立：一栏接口失败只影响自己。

export type ExchangeTab = 'nodes' | 'events' | 'goods' | 'tasks' | 'stalls'

/** 栏位顺序：胶囊左右排、切栏动画方向都用它（「节点」在最前，是默认栏）。 */
export const EXCHANGE_TAB_ORDER: readonly ExchangeTab[] = ['nodes', 'events', 'goods', 'tasks', 'stalls']

/** 走线上数据的四栏：兜底、空状态「看看别的」都在四栏里找，不把静态的「节点」栏算进去。 */
type DataTab = Exclude<ExchangeTab, 'nodes'>
const DATA_TAB_ORDER: readonly DataTab[] = ['events', 'goods', 'tasks', 'stalls']

type TabMeta = { key: ExchangeTab; label: string; go: string; icon: LucideIcon; empty: string }

export const EXCHANGE_TABS: readonly TabMeta[] = [
  { key: 'nodes', label: '节点', go: '详情', icon: MapPin, empty: '这个地区还没有节点' },
  { key: 'events', label: '活动', go: '去报名', icon: CalendarDays, empty: '节点办活动时会出现在这里' },
  { key: 'goods', label: '商品', go: '去换', icon: Gift, empty: '节点在广场发带 #商品 的帖子就会出现' },
  { key: 'tasks', label: '任务', go: '去做', icon: HandHelping, empty: '节点发任务时会出现在这里' },
  { key: 'stalls', label: '摊位', go: '去换', icon: Store, empty: '摊位名单还在收集' },
]

const TAB_META: Record<ExchangeTab, TabMeta> = {
  nodes: EXCHANGE_TABS[0], events: EXCHANGE_TABS[1], goods: EXCHANGE_TABS[2], tasks: EXCHANGE_TABS[3], stalls: EXCHANGE_TABS[4],
}

/** 未登录时「登录后布置摊位」登录完回到摊位栏。 */
const STALL_RETURN_TO = '/alliance/exchange?tab=stalls'

/** 减少动态时滚动不用 smooth。 */
function reducedMotion() {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/** 「去换」的站内目标。摊位示例条目没有目标，点了只弹 toast。 */
export type ExchangeTarget =
  | { kind: 'event'; id: string }
  | { kind: 'task'; id: string }
  | { kind: 'post'; id: string }
  | { kind: 'send'; id: string }

export type ExchangeItem = {
  id: string
  title: string
  meta: string
  /** 稻米数额：活动 / 商品 / 摊位是价格，任务是用稻米数额。解析不出的商品价格为 null。 */
  price: number | null
  cover: string
  note: string
  sample: boolean
  target: ExchangeTarget | null
}

export type ExchangeList = { items: ExchangeItem[]; error: string }
export type ExchangeData = { events: ExchangeList; goods: ExchangeList; tasks: ExchangeList; stalls: ExchangeList }

/** 乡建页入口卡用的摘要：最便宜的四样（手机显示三样）+ 四栏总数。 */
export type ExchangePileItem = { name: string; price: number }
export type ExchangeSummary = { pile: ExchangePileItem[]; total: number; cheapest: number | null }

// ---------- 价格解析与排序 ----------

/** 商品帖没有结构化价格，只有正文里的「参考稻米：N」或「N 稻米」；解析不出返回 null（显示「价格面议」）。 */
export function parseExchangePrice(text: string | null | undefined): number | null {
  const value = String(text ?? '')
  const reference = value.match(/参考稻米\s*[:：]\s*(\d{1,7})/)
  if (reference) return Number(reference[1])
  const amounts = (value.match(/(\d{1,7})\s*个?\s*(?:乡建)?稻米/g) ?? []).map((item) => Number(item.replace(/[^\d]/g, '')))
  const unique = [...new Set(amounts)]
  return unique.length === 1 ? unique[0] : null
}

/** 按稻米数额从小到大；面议（null）排最后。 */
export function sortExchangeItems(items: ExchangeItem[]): ExchangeItem[] {
  const key = (item: ExchangeItem) => item.price == null ? Number.POSITIVE_INFINITY : item.price
  return [...items].sort((a, b) => {
    const left = key(a)
    const right = key(b)
    if (left === right) return 0
    return left < right ? -1 : 1
  })
}

/** 真实条目排在示例前面，组内保持传进来的顺序。 */
const realFirst = <T extends { sample?: boolean }>(list: T[]) => [...list.filter((x) => !x.sample), ...list.filter((x) => x.sample)]

/** 入口卡签堆的名字：超过 6 个字截断加「…」。 */
export function cutExchangeName(name: string): string {
  const chars = Array.from(name)
  return chars.length > 6 ? `${chars.slice(0, 6).join('')}…` : name
}

// ---------- 线上筛选规则 ----------

/** 活动：收费、且报名中 / 已开始。 */
export function isExchangeEvent(event: Pick<RiceEvent, 'fee_amount' | 'status'>) {
  return event.fee_amount > 0 && (event.status === 'open' || event.status === 'in_progress')
}

/** 任务：只要进行中。 */
export function isExchangeTask(task: Pick<RiceTask, 'status'>) {
  return task.status === 'open'
}

/** 摊位：active: false 的不显示。 */
export function isActiveVendor(vendor: Pick<Vendor, 'active'>) {
  return vendor.active
}

function monthDay(value: string | null | undefined) {
  if (!value || !Number.isFinite(Date.parse(value))) return ''
  const text = beijingDateTimeValue(value)
  return `${Number(text.slice(5, 7))}月${Number(text.slice(8, 10))}日`
}

function joined(parts: Array<string | null | undefined>) {
  return parts.filter((part): part is string => Boolean(part && part.trim())).join(' · ')
}

/** 商品标题：正文第一行，去掉 #话题。 */
export function productTitle(text: string | null | undefined) {
  const line = String(text ?? '').split('\n').map((part) => part.replace(/#\S+/g, '').trim()).find(Boolean)
  return line || '商品帖'
}

export function eventExchangeItem(event: RiceEvent): ExchangeItem {
  const cover = attachmentImages(event.attachments)[0]?.src ?? ''
  return {
    id: event.id,
    title: event.title,
    meta: joined([event.node?.name, monthDay(event.starts_at), event.location]),
    price: event.fee_amount,
    cover,
    note: '',
    sample: false,
    target: { kind: 'event', id: event.id },
  }
}

export function taskExchangeItem(task: RiceTask): ExchangeItem {
  const cover = attachmentImages(task.attachments)[0]?.src ?? ''
  return {
    id: task.id,
    title: task.title,
    meta: joined([task.node?.name, task.capacity ? `招 ${task.capacity} 人` : '', task.application_deadline ? `${monthDay(task.application_deadline)}截止` : '']),
    price: task.reward_amount,
    cover,
    note: '',
    sample: false,
    target: { kind: 'task', id: task.id },
  }
}

export function productExchangeItem(post: PostView): ExchangeItem {
  return {
    id: post.uri,
    title: productTitle(post.record.text),
    meta: `${authorDisplayName(post.author)} · 广场商品帖`,
    price: parseExchangePrice(post.record.text),
    cover: post.images?.[0]?.src ?? '',
    note: '',
    sample: false,
    target: { kind: 'post', id: post.uri },
  }
}

export function vendorExchangeItem(vendor: Vendor): ExchangeItem {
  return {
    id: `${vendor.handle}:${vendor.item}`,
    title: vendor.item,
    meta: joined([vendor.name, vendor.spot]),
    price: vendor.price,
    cover: '',
    note: vendor.note ?? '',
    sample: vendor.sample,
    // 示例摊位点了不跳转；真实摊位去送稻米页，收款人预填摊主。
    target: vendor.sample ? null : { kind: 'send', id: vendor.handle },
  }
}

// ---------- 取数（服务端函数；四栏各自兜错） ----------

type Settled<T> = { value: T | null; error: string }

function settled<T>(result: PromiseSettledResult<T>): Settled<T> {
  if (result.status === 'fulfilled') return { value: result.value, error: '' }
  return { value: null, error: result.reason instanceof Error ? result.reason.message : '没加载出来' }
}

export async function loadExchangeData(): Promise<ExchangeData> {
  const [events, tasks, goods] = await Promise.allSettled([
    fetchEventPage({}),
    fetchTaskPage({ limit: 50 }),
    loadPostPage({ tag: '商品', limit: 100 }),
  ])
  const eventPage = settled(events)
  const taskPage = settled(tasks)
  const postPage = settled(goods)
  return {
    events: {
      items: eventPage.value ? sortExchangeItems(eventPage.value.data.filter(isExchangeEvent).map(eventExchangeItem)) : [],
      error: eventPage.error,
    },
    tasks: {
      items: taskPage.value ? sortExchangeItems(taskPage.value.data.filter(isExchangeTask).map(taskExchangeItem)) : [],
      error: taskPage.error,
    },
    goods: {
      items: postPage.value ? sortExchangeItems(postPage.value.posts.map(productExchangeItem)) : [],
      error: postPage.error,
    },
    stalls: { items: realFirst(sortExchangeItems(loadVendors().filter(isActiveVendor).map(vendorExchangeItem))), error: '' },
  }
}

export const getExchangeData = createServerFn({ method: 'POST' }).handler(() => loadExchangeData())

export function buildExchangeSummary(data: ExchangeData): ExchangeSummary {
  const priced = realFirst(sortExchangeItems([...data.events.items, ...data.goods.items, ...data.stalls.items].filter((item) => item.price != null)))
  const pile = priced.slice(0, 4).map((item) => ({ name: cutExchangeName(item.title), price: item.price as number }))
  return {
    pile,
    total: data.events.items.length + data.goods.items.length + data.tasks.items.length + data.stalls.items.length,
    // 签堆按真实在前排，但「最少 N 稻米起」说全体的最小价
    cheapest: priced.length ? Math.min(...priced.map((item) => item.price as number)) : null,
  }
}

export async function loadExchangeSummary(): Promise<ExchangeSummary> {
  return buildExchangeSummary(await loadExchangeData())
}

export const getExchangeSummary = createServerFn({ method: 'POST' }).handler(() => loadExchangeSummary())

/** 按活动 → 商品 → 任务 → 摊位的顺序取第一个有内容的栏；四栏全空返回 null。
 *  默认栏是「节点」（静态 29 个，不会空），这个函数留给需要按内容兜底的入口用。 */
export function firstExchangeTabWithItems(data: ExchangeData): ExchangeTab | null {
  return DATA_TAB_ORDER.find((key) => data[key].items.length > 0) ?? null
}

// ---------- 页面 ----------

export type ExchangePageProps = {
  data: ExchangeData
  tab: ExchangeTab
  region: string
  onTabChange: (tab: ExchangeTab) => void
  onRegionChange: (region: string) => void
  onRetry?: () => void
}

export function ExchangePage({ data, tab, region, onTabChange, onRegionChange, onRetry }: ExchangePageProps) {
  const { toast, toastNode } = useToast()
  // 新列表从胶囊所在方向进来 8px；首次进入只淡入。
  const [dir, setDir] = useState<'' | 'left' | 'right'>('')

  // 摊主是当前登录账号，自己的摊位只在浏览器里读（localStorage 按 did 分键）。
  const { session } = useStoredSession()
  const { stalls: myStalls, add: addStall, remove: removeStall } = useMyStalls(session?.user.did ?? null)
  const [composing, setComposing] = useState(false)
  const [placedId, setPlacedId] = useState<string | null>(null)
  const stallTop = useRef<HTMLButtonElement>(null)
  const placedTimer = useRef<number | null>(null)
  useEffect(() => () => { if (placedTimer.current) window.clearTimeout(placedTimer.current) }, [])

  const list = tab === 'nodes' ? null : data[tab]
  const meta = TAB_META[tab]
  const EmptyIcon = meta.icon
  const myItems = tab === 'stalls' ? myStalls.map(myStallExchangeItem) : []
  const stallFull = myStalls.length >= MY_STALLS_MAX

  // 摆上摊位：写 localStorage → 关弹层 → 滚到摊位栏顶 → 新卡落下（M2）→ toast。
  const placeStall = (draft: MyStallDraft): boolean => {
    const stall = addStall(draft)
    if (!stall) { toast('这台手机存不了，换个浏览器试试', 'error'); return false }
    setComposing(false)
    setPlacedId(stall.id)
    if (placedTimer.current) window.clearTimeout(placedTimer.current)
    placedTimer.current = window.setTimeout(() => setPlacedId((current) => current === stall.id ? null : current), 1300)
    stallTop.current?.scrollIntoView({ block: 'start', behavior: reducedMotion() ? 'auto' : 'smooth' })
    toast('摊位摆好了')
    return true
  }

  // 撤下：不用 confirm，点了直接删（小项目不做撤销）。
  const takeDown = (id: string) => {
    removeStall(id)
    setPlacedId((current) => current === id ? null : current)
    toast('已撤下，可以重新布置')
  }

  const stallAction = (ref?: Ref<HTMLButtonElement>) => session
    ? <button ref={ref} type="button" className="xj-btn xj-btn--primary xj-btn--lg xj-btn--block xj-stall-open" disabled={stallFull} onClick={() => setComposing(true)}>
      <Plus size={20} strokeWidth={1.75} aria-hidden="true" />布置我的摊位
    </button>
    : <Link to="/login" search={{ returnTo: STALL_RETURN_TO }} className="xj-btn xj-btn--secondary xj-btn--lg xj-btn--block xj-stall-open">登录后布置摊位</Link>

  // 「节点」栏是静态 JSON（29 个，按 JSON 原顺序），地区胶囊只在节点栏显示。
  const marketNodeList = marketNodes()
  const regions = regionChips(marketNodeList)
  const filteredNodes = region
    ? marketNodeList.filter((node) => regionOf(node) === region)
    : marketNodeList

  const changeTab = (next: ExchangeTab) => {
    if (next === tab) return
    setDir(EXCHANGE_TAB_ORDER.indexOf(next) > EXCHANGE_TAB_ORDER.indexOf(tab) ? 'right' : 'left')
    onTabChange(next)
  }
  // 「看看别的」：切到下一个有内容的栏；全空时不放按钮（只在四栏里找）。
  const nextWithItems = tab === 'nodes'
    ? null
    : DATA_TAB_ORDER
      .slice(DATA_TAB_ORDER.indexOf(tab) + 1)
      .concat(DATA_TAB_ORDER.slice(0, DATA_TAB_ORDER.indexOf(tab)))
      .find((key) => data[key].items.length > 0)

  const notice = tab === 'stalls'
    ? <p className="xj-vendor-notice"><Info size={18} strokeWidth={1.75} aria-hidden="true" /><span>摊位由节点和大家自己填，以现场为准。</span></p>
    : null

  const nextButton = nextWithItems
    ? <button type="button" className="xj-btn xj-btn--secondary xj-btn--sm" onClick={() => changeTab(nextWithItems)}>看看别的</button>
    : null
  // 自己的摊位都撤下、示例也不在时，空状态里也放一个「布置我的摊位」。
  const emptyActions = tab === 'stalls' ? <>{stallAction()}{nextButton}</> : nextButton ?? undefined

  return <div className="page xj-exchange-page">
    <header className="xj-exchange-head">
      <h1>乡建市集</h1>
      <p>按地区找节点：买东西、订体验，也能用稻米换</p>
    </header>
    {tab === 'nodes' && <>
      <p className="xj-region-label">在哪儿</p>
      <div className="xj-chip-row xj-region-row" role="group" aria-label="地区">
        <button type="button" className="xj-chip" aria-pressed={region === ''} onClick={() => onRegionChange('')}>
          全部<small>{marketNodeList.length}</small>
        </button>
        {regions.map(({ region: key, label, count }) => (
          <button key={key} type="button" className="xj-chip" aria-pressed={region === key} onClick={() => onRegionChange(key)}>
            {label}<small>{count}</small>
          </button>
        ))}
      </div>
    </>}
    <div className="xj-chip-row xj-exchange-tabs" role="group" aria-label="兑换分类">
      {EXCHANGE_TABS.map(({ key, label }) => {
        const column = key === 'nodes' ? { items: filteredNodes, error: '' } : data[key]
        // 「摊位」条数加上自己摆的；首页「乡建市集」格的计数不走这里，保持原口径。
        const mine = key === 'stalls' ? myStalls.length : 0
        return <button key={key} type="button" className="xj-chip" aria-pressed={tab === key} onClick={() => changeTab(key)}>
          {label}
          {column.error ? null : <small>{column.items.length + mine}</small>}
        </button>
      })}
    </div>
    <div key={tab} className="xj-exchange-list" data-dir={dir || undefined}>
      {tab === 'nodes'
        ? <>
          {filteredNodes.length
            ? <div key={region} className="xj-card-stack xj-node-list" data-settle>
              {filteredNodes.map((node, index) => (
                <NodeCard key={node.id} profile={node} style={{ ['--i' as string]: Math.min(index, 5) } as CSSProperties} />
              ))}
            </div>
            : <EmptyState
              className="xj-empty xj-exchange-empty"
              icon={<span className="xj-empty__icon"><MapPin size={40} strokeWidth={1.75} aria-hidden="true" /></span>}
              title="这个地区还没有节点"
              actions={<button type="button" className="xj-btn xj-btn--secondary xj-btn--sm" onClick={() => onRegionChange('')}>看全部地区</button>}
            />}
          <Link to="/alliance/youth" className="xj-link xj-node-market-link">有 {nodeNeedCount} 个节点在找人 → 想来乡村的年轻人</Link>
        </>
        : <>
          {tab === 'stalls' && stallAction(stallTop)}
          {tab === 'stalls' && session && stallFull ? <p className="xj-field-note xj-stall-full-note">最多摆 {MY_STALLS_MAX} 个摊位，撤下一个再摆</p> : null}
          {notice}
          {list!.error
            ? <div className="xj-exchange-fail">
              <EmptyState
                className="xj-empty"
                icon={<span className="xj-empty__icon"><CloudOff size={40} strokeWidth={1.75} aria-hidden="true" /></span>}
                title="没加载出来"
                description="网络不太好，再试一次"
                actions={<button type="button" className="xj-btn xj-btn--secondary xj-btn--sm" onClick={onRetry}>重试</button>}
              />
            </div>
            : myItems.length + list!.items.length
              ? <div className="xj-card-stack">
                {myItems.map((item) => <MyStallCard key={item.id} item={item} placed={item.id === placedId} onRemove={() => takeDown(item.id)} />)}
                {list!.items.map((item) => <TradeCard key={item.id} tab={tab} item={item} onSample={() => toast('这是示例，不会真的转出')} />)}
              </div>
              : <EmptyState
                className="xj-empty xj-exchange-empty"
                icon={<span className="xj-empty__icon"><EmptyIcon size={40} strokeWidth={1.75} aria-hidden="true" /></span>}
                title="这一栏暂时没有"
                description={meta.empty}
                actions={emptyActions}
              />}
        </>}
    </div>
    {composing && session ? <MyStallSheet onSubmit={placeStall} onClose={() => setComposing(false)} /> : null}
    {toastNode}
  </div>
}

// ---------- 加载骨架：页面头与胶囊行照常，列表放 3 张卡片骨架 ----------

/** 兑换页骨架：点入口卡后立刻有反馈，不等旧页面停留。胶囊条数位置空着；卡片只留轮廓 + 两行文字条 + 底部按钮条，不放封面大灰块。 */
export function ExchangeSkeleton() {
  return <div className="page xj-exchange-page" aria-busy="true" aria-label="正在加载乡建市集">
    <header className="xj-exchange-head">
      <h1>乡建市集</h1>
      <p>按地区找节点：买东西、订体验，也能用稻米换</p>
    </header>
    <div className="xj-chip-row xj-exchange-tabs" role="group" aria-label="兑换分类">
      {EXCHANGE_TABS.map(({ key, label }) => <span key={key} className="xj-chip" aria-hidden="true">{label}</span>)}
    </div>
    <div className="xj-card-stack" aria-hidden="true">
      {[0, 1, 2].map((index) => <div key={index} className="xj-card xj-exchange-skeleton">
        <span className="xj-exchange-skeleton__bar" />
        <span className="xj-exchange-skeleton__bar xj-exchange-skeleton__bar--short" />
        <span className="xj-exchange-skeleton__foot">
          <span className="xj-exchange-skeleton__price" />
          <span className="xj-exchange-skeleton__btn" />
        </span>
      </div>)}
    </div>
  </div>
}

export function TradeCard({ tab, item, onSample }: { tab: ExchangeTab; item: ExchangeItem; onSample: () => void }) {
  const meta = TAB_META[tab]
  const Icon = meta.icon
  const titles = <>
    <span className="xj-exchange-trade__title-row">
      <span className="xj-exchange-trade__title">{item.title}</span>
      {item.sample ? <SampleTag /> : null}
    </span>
    <span className="xj-exchange-trade__meta">{item.meta}</span>
  </>
  const foot = <span className="xj-exchange-trade__foot">
    {tab === 'tasks'
      ? <span className="xj-exchange-earn">得 <GrainAmountInline value={item.price ?? 0} /></span>
      : <PriceTag amount={item.price} />}
    <span className="xj-btn xj-btn--secondary xj-btn--sm">{meta.go}<ChevronRight size={18} strokeWidth={1.75} aria-hidden="true" /></span>
  </span>
  const note = item.note ? <span className="xj-exchange-trade__note">{item.note}</span> : null
  const content = item.cover
    ? <>
      <span className="xj-image-placeholder xj-exchange-trade__cover">
        <Wheat className="xj-wheat" strokeWidth={1.75} aria-hidden="true" />
        <img src={item.cover} alt="" loading="lazy" onError={(event) => { event.currentTarget.style.display = 'none' }} />
      </span>
      <span className="xj-exchange-trade__body">{titles}{foot}{note}</span>
    </>
    : <span className="xj-exchange-trade__body xj-exchange-trade__body--figure">
      <span className="xj-exchange-trade__head">
        <span className="xj-exchange-trade__icon"><Icon size={22} strokeWidth={1.75} aria-hidden="true" /></span>
        <span className="xj-exchange-trade__titles">{titles}</span>
      </span>
      {foot}
      {note}
    </span>

  const className = 'xj-card xj-card--press xj-exchange-trade'
  if (item.sample || !item.target) return <button type="button" className={className} onClick={onSample}>{content}</button>
  const target = item.target
  if (target.kind === 'event') return <Link to="/events/$eventId" params={{ eventId: target.id }} className={className}>{content}</Link>
  if (target.kind === 'task') return <Link to="/tasks/$taskId" params={{ taskId: target.id }} className={className}>{content}</Link>
  if (target.kind === 'send') return <Link to="/me/grains/send" search={{ to: target.id }} className={className}>{content}</Link>
  return <Link to="/posts" search={{ uri: target.id }} className={className}>{content}</Link>
}

/** 任务栏「得 N」用稻米数额，不用价格签：任务是挣稻米。 */
export function GrainAmountInline({ value }: { value: number }) {
  return <span className="xj-grain-amount" role="img" aria-label={`${value} 稻米`}>
    <span className="xj-grain-amount__num">{value.toLocaleString('en-US')}</span>
    <Wheat className="xj-wheat" strokeWidth={1.75} aria-hidden="true" />
  </span>
}

// ---------- 乡建页入口卡 ----------

export function ExchangeEntry() {
  const [summary, setSummary] = useState<ExchangeSummary | null>(null)
  // 兑换数据没到 / 取不到：只显示标题和副行，不骨架、不报错，入口照样能点。
  useEffect(() => {
    let active = true
    getExchangeSummary().then((value) => { if (active) setSummary(value) }).catch(() => { /* 入口不报错，进去再重试 */ })
    return () => { active = false }
  }, [])
  return <ExchangeEntryView summary={summary} />
}

export function ExchangeEntryView({ summary }: { summary: ExchangeSummary | null }) {
  const total = summary?.total ?? 0
  const pile = summary?.pile ?? []
  const hint = summary && total === 0
    ? '节点正在上架，过几天再来看看'
    : pile.length
      ? `最少 ${pile[0].price} 稻米起，活动、商品、摊位都有`
      : '按地区找节点、买东西、订体验'
  return <Link to="/alliance/exchange" className="xj-card xj-card--tint xj-card--press xj-exchange-entry">
    <span className="xj-exchange-entry__head">
      <Wheat size={24} strokeWidth={1.75} aria-hidden="true" className="xj-exchange-entry__wheat" />
      <span className="xj-exchange-entry__title">乡建市集</span>
      {total > 0 ? <span className="xj-exchange-entry__more">{total} 样<ChevronRight size={20} strokeWidth={1.75} aria-hidden="true" /></span> : null}
    </span>
    {pile.length ? <span className="xj-exchange-entry__pile">
      {pile.map((item) => <span key={`${item.name}:${item.price}`}><PriceTag amount={item.price} size="sm" /><em>{item.name}</em></span>)}
    </span> : null}
    <span className="xj-exchange-entry__hint">{hint}</span>
  </Link>
}
