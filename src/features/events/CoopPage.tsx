import { EmptyState } from '@astryxdesign/core/EmptyState'
import { Link } from '@tanstack/react-router'
import { Check, ChevronRight, Clock, Copy, HeartHandshake, Stamp, Wheat } from 'lucide-react'

import { Avatar } from '~/components/Avatar'
import { COPY_FAILED } from '~/components/CopyButton'
import { SampleTag } from '~/components/SampleTag'
import { useToast } from '~/components/Toast'
import type { CoopEvent, CoopPledge } from './coop-data'
import './coop.css'

// 共创活动：活动页入口卡、列表 /events/coop、详情 /events/coop/$id。
// 数据是打包进来的静态 JSON（content/coop.json），列表与详情都在路由 loader 里取，页面不写加载和出错态。
// 出资状态只读 JSON，不做本地「我转了」标记。示例条目上会花出稻米的按钮照常显示，但点了不跳转、只弹提示。

/** 分享文案里的站点地址。 */
export const COOP_SITE = 'https://xjdao.xyz'
export const COOP_COPY_DONE = '已复制，可以粘贴到群里'
export const COOP_COPY_FAILED = COPY_FAILED
/** 示例条目上会花出稻米的按钮（去转 / 我也出一份 / 还想出一份）点了只弹这句，不跳转。 */
export const COOP_SAMPLE_TOAST = '这是示例，不会真的转出'

export type CoopSummary = { confirmed: number; pending: number; toSend: number; target: number; pct: number; done: boolean }

/** 三家状态合计与百分比：百分比只按「已确认」算。 */
export function coopSummary(event: Pick<CoopEvent, 'target' | 'pledges'>): CoopSummary {
  let confirmed = 0
  let pending = 0
  let toSend = 0
  for (const pledge of event.pledges) {
    if (pledge.state === 'confirmed') confirmed += pledge.amount
    else if (pledge.state === 'pending') pending += pledge.amount
    else toSend += pledge.amount
  }
  const target = Math.max(0, event.target)
  return {
    confirmed, pending, toSend, target,
    pct: target > 0 ? Math.min(100, Math.round(confirmed / target * 100)) : 0,
    done: target > 0 && confirmed >= target,
  }
}

/** 进度条两段宽度（%）：已确认按目标算，等确认接在后面，两段之和不超过 100。 */
export function coopBarWidths(summary: CoopSummary): { confirmed: number; pending: number } {
  const confirmed = summary.target > 0 ? Math.min(100, summary.confirmed / summary.target * 100) : 0
  const pending = summary.target > 0 ? Math.min(100 - confirmed, summary.pending / summary.target * 100) : 0
  return { confirmed, pending }
}

/** 列表排序：未凑齐的在前（日期近→远），已凑齐的在后。 */
export function sortCoopEvents(events: CoopEvent[]): CoopEvent[] {
  return [...events].sort((left, right) => {
    const leftDone = coopSummary(left).done
    const rightDone = coopSummary(right).done
    if (leftDone !== rightDone) return leftDone ? 1 : -1
    return String(left.when).localeCompare(String(right.when))
  })
}

/** 活动页入口卡展示哪一个：进行中且已确认比例最低的；全部凑齐时取最近一个。 */
export function coopFocusEvent(events: CoopEvent[]): CoopEvent | null {
  if (!events.length) return null
  const unfinished = events.filter((event) => !coopSummary(event).done).sort((left, right) => coopSummary(left).pct - coopSummary(right).pct)
  if (unfinished.length) return unfinished[0]
  return [...events].sort((left, right) => String(right.when).localeCompare(String(left.when)))[0]
}

/** 出资行顺序：还没转 → 等确认 → 已到账；已凑齐时按金额从大到小。 */
export function orderPledges(event: CoopEvent): CoopPledge[] {
  const order: Record<CoopPledge['state'], number> = { to_send: 0, pending: 1, confirmed: 2 }
  const done = coopSummary(event).done
  return [...event.pledges].sort((left, right) => done ? right.amount - left.amount : order[left.state] - order[right.state])
}

/** 「12月6日」：coop.json 的 when 是 YYYY-MM-DD，列表和详情都写月日。 */
export function coopDateLabel(when: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(when)
  return match ? `${Number(match[2])}月${Number(match[3])}日` : when
}

/** 时间 · 地点 · 一句说明。 */
export function coopMetaLine(event: Pick<CoopEvent, 'when' | 'where' | 'description'>): string {
  return [coopDateLabel(event.when), event.where, event.description].filter((part) => Boolean(part && part.trim())).join(' · ')
}

const fmt = (value: number) => value.toLocaleString('en-US')

/** 「复制给群里」的文案（进行中列出待转清单，已凑齐报喜）。 */
export function buildCoopDraft(event: CoopEvent): string {
  const summary = coopSummary(event)
  const lines: string[] = []
  if (summary.done) {
    lines.push(`${event.title} · 稻米凑齐了 ${fmt(summary.confirmed)}/${fmt(summary.target)}`)
    lines.push(`谢谢 ${event.pledges.map((pledge) => pledge.name).join('、')}`)
  } else {
    const todo = event.pledges.filter((pledge) => pledge.state === 'to_send')
    if (todo.length) {
      lines.push(`${event.title} · 还差 ${fmt(summary.toSend)} 稻米`)
      for (const pledge of todo) lines.push(`${pledge.name}：${fmt(pledge.amount)} → 转给 @${event.payee.handle}，转完回一句「转了」`)
    } else {
      lines.push(`${event.title} · 承诺已全部转出，等主理节点确认`)
    }
    lines.push(`目标 ${fmt(summary.target)}，已确认 ${fmt(summary.confirmed)}`)
  }
  lines.push(`${COOP_SITE}/events/coop/${event.id}`)
  return lines.join('\n')
}

export type CoopUseRow = { item: string; amount: number; pct: number; color: 1 | 2 | 3 | 4 }

/** 用途分段：宽度按金额占比；最多 4 段，第 5 项起合并成「其他」。没有用途数据时整块不显示。 */
export function coopUses(uses: CoopEvent['uses']): { total: number; rows: CoopUseRow[] } | null {
  const positive = uses.filter((use) => use.amount > 0)
  if (!positive.length) return null
  const total = positive.reduce((sum, use) => sum + use.amount, 0)
  const merged = positive.length <= 4
    ? positive
    : [...positive.slice(0, 3), { item: '其他', amount: positive.slice(3).reduce((sum, use) => sum + use.amount, 0) }]
  return {
    total,
    rows: merged.map((use, index) => ({ ...use, pct: Math.round(use.amount / total * 100), color: (index + 1) as CoopUseRow['color'] })),
  }
}

// ---------- 小组件 ----------

/** 稻米数额：用公共的 xj-grain-amount（数字 720 字重 + 稻穗）。 */
export function CoopAmount({ value, size }: { value: number; size?: 'card' | 'display' }) {
  return <span className={`xj-grain-amount${size ? ` xj-grain-amount--${size}` : ''}`} role="img" aria-label={`${fmt(value)} 稻米`}>
    <span className="xj-grain-amount__num">{fmt(value)}</span>
    <Wheat className="xj-wheat" strokeWidth={1.75} aria-hidden="true" />
  </span>
}

/** 进度条：一条轨道两段填充，挂载即播，减少动态时由全局规则直接显示终态。 */
export function CoopBar({ event, variant }: { event: CoopEvent; variant?: 'thin' | 'list' }) {
  const summary = coopSummary(event)
  const widths = coopBarWidths(summary)
  const size = variant === 'thin' ? ' is-thin' : variant === 'list' ? ' is-list' : ''
  return <div className={`xj-coop-bar${size}`} role="meter" aria-valuemin={0} aria-valuemax={summary.target}
    aria-valuenow={summary.confirmed} aria-label={`已确认 ${fmt(summary.confirmed)}，目标 ${fmt(summary.target)}`}>
    <span className="xj-coop-bar__confirmed" style={{ width: `${widths.confirmed}%` }} />
    {widths.pending > 0 ? <span className="xj-coop-bar__pending" style={{ width: `${widths.pending}%` }} /> : null}
  </div>
}

/** 出资状态徽章：图标 + 字 + 底色三重区分，不只靠颜色。 */
export function CoopStateBadge({ state }: { state: CoopPledge['state'] }) {
  if (state === 'confirmed') return <span className="xj-badge xj-badge--tint"><Check size={16} strokeWidth={1.75} aria-hidden="true" />已到账</span>
  if (state === 'pending') return <span className="xj-badge xj-badge--neutral"><Clock size={16} strokeWidth={1.75} aria-hidden="true" />等确认</span>
  return <span className="xj-badge xj-badge--grain">还没转</span>
}

export function CompleteBadge() {
  return <span className="xj-badge xj-badge--tint"><Stamp size={16} strokeWidth={1.75} aria-hidden="true" />已凑齐</span>
}

const pledgeCount = (event: CoopEvent) => `${event.pledges.length} 家`

// ---------- 活动页入口卡 ----------

/** `/events` 顶部的共创入口卡：只展示最需要人出力的那一个；没有共创活动时不渲染。 */
export function CoopEntry({ events }: { events: CoopEvent[] }) {
  const focus = coopFocusEvent(events)
  if (!focus) return null
  const summary = coopSummary(focus)
  return <Link to="/events/coop" className="xj-card xj-card--tint xj-card--press xj-coop-entry">
    <span className="xj-coop-entry__head">
      <HeartHandshake size={24} strokeWidth={1.75} className="xj-coop-entry__icon" aria-hidden="true" />
      <h2 className="xj-coop-entry__title">共创活动</h2>
      <span className="xj-coop-entry__more">{events.length} 个<ChevronRight size={20} strokeWidth={1.75} aria-hidden="true" /></span>
    </span>
    <span className="xj-coop-entry__sub">几个节点一起出稻米办的事</span>
    <span className="xj-coop-entry__mini">
      <span className="xj-coop-entry__name">{focus.title}</span>
      {summary.done
        ? <CompleteBadge />
        : <span className="xj-coop-entry__nums"><CoopAmount value={summary.confirmed} /> <span className="xj-coop-entry__of">/ {fmt(summary.target)}</span></span>}
    </span>
    <CoopBar event={focus} variant="thin" />
  </Link>
}

// ---------- 共创列表 ----------

export function CoopListCard({ event }: { event: CoopEvent }) {
  const summary = coopSummary(event)
  const waiting = event.pledges.filter((pledge) => pledge.state === 'to_send').length
  return <Link to="/events/coop/$id" params={{ id: event.id }} className="xj-card xj-card--press xj-coop-card">
    <span className="xj-coop-card__title-row">
      <h3 className="xj-coop-card__title">{event.title}</h3>
      {event.sample ? <SampleTag /> : null}
    </span>
    <span className="xj-coop-card__meta">{coopMetaLine(event)}</span>
    <span className="xj-coop-card__nums">
      <span className="xj-coop-card__amount"><CoopAmount value={summary.confirmed} size="card" /> <span className="xj-coop-card__of">/ {fmt(summary.target)}</span></span>
      {summary.done ? <CompleteBadge /> : <span className="xj-coop-pct">{summary.pct}%</span>}
    </span>
    <CoopBar event={event} variant="list" />
    <p className="xj-coop-card__foot">
      {pledgeCount(event)}出 · {waiting ? <b>{waiting} 家还没转</b> : summary.done ? '全部到账' : '等确认'}
    </p>
  </Link>
}

export function CoopList({ events }: { events: CoopEvent[] }) {
  const ordered = sortCoopEvents(events)
  return <div className="page xj-coop-page">
    <header className="xj-coop-head">
      <h1>共创活动</h1>
      <p className="xj-coop-head__lead">几个节点一起出稻米办的事</p>
    </header>
    {ordered.length
      ? <section className="xj-coop-list" aria-label="共创活动">{ordered.map((event) => <CoopListCard event={event} key={event.id} />)}</section>
      : <EmptyState
        className="xj-empty xj-coop-empty"
        icon={<span className="xj-empty__icon"><HeartHandshake size={40} strokeWidth={1.75} aria-hidden="true" /></span>}
        title="还没有共创活动。"
        description="几个节点想一起办事、一起出稻米，可以在群里说一声"
      />}
  </div>
}

// ---------- 共创详情 ----------

export function CoopDetail({ event }: { event: CoopEvent | null }) {
  const { toast, toastNode } = useToast()
  if (!event) {
    return <div className="page xj-coop-page">
      <div className="xj-coop-missing">
        <p className="xj-coop-missing__text">没找到这个共创活动</p>
        <Link to="/" className="xj-btn xj-btn--text">回首页</Link>
      </div>
    </div>
  }
  const summary = coopSummary(event)
  const uses = coopUses(event.uses)
  const copy = async () => {
    try { await navigator.clipboard.writeText(buildCoopDraft(event)); toast(COOP_COPY_DONE) }
    catch { toast(COOP_COPY_FAILED, 'error') }
  }
  const sendHref = { to: '/me/grains/send', search: { to: event.payee.handle } } as const
  // 示例条目：按钮照常显示，点了不跳转，只弹提示
  const sampleOnly = () => toast(COOP_SAMPLE_TOAST)
  return <div className="page xj-coop-page">
    <header className="xj-coop-head">
      <span className="xj-coop-detail-title">
        <h1>{event.title}</h1>
        {event.sample ? <SampleTag /> : null}
      </span>
      <p className="xj-coop-head__meta">{coopMetaLine(event)}</p>
      <p className="xj-coop-head__meta">{event.host.name}发起</p>
    </header>

    <section className="xj-card xj-coop-progress" aria-label="凑了多少">
      <div className="xj-coop-progress__label"><span>已确认</span>{summary.done ? <CompleteBadge /> : null}</div>
      <div className="xj-coop-progress__big">
        <CoopAmount value={summary.confirmed} size="display" />
        {summary.done ? null : <span className="xj-coop-pct">{summary.pct}%</span>}
      </div>
      <p className="xj-coop-progress__goal">目标 {fmt(summary.target)}{summary.done ? ` · ${pledgeCount(event)}一起凑齐` : ''}</p>
      <CoopBar event={event} />
      {summary.done ? null : <div className="xj-coop-legend">
        <span><i className="is-confirmed" />已到账 {fmt(summary.confirmed)}</span>
        <span><i className="is-pending" />等确认 {fmt(summary.pending)}</span>
        <span><i className="is-to-send" />还没转 {fmt(summary.toSend)}</span>
      </div>}
    </section>

    <div className="xj-section-title"><h2>谁出了稻米</h2><span className="xj-coop-aside">{pledgeCount(event)}</span></div>
    <section className="xj-card xj-coop-pledges">{orderPledges(event).map((pledge) => <div className="xj-coop-pledge" key={`${pledge.handle}:${pledge.name}`}>
      <Avatar name={pledge.name} />
      <span className="xj-coop-pledge__main">
        <span className="xj-coop-pledge__name">{pledge.name}</span>
        <CoopStateBadge state={pledge.state} />
      </span>
      <span className="xj-coop-pledge__side">
        <CoopAmount value={pledge.amount} />
        {pledge.state === 'to_send' && !summary.done
          ? event.sample
            ? <button type="button" className="xj-btn xj-btn--grain xj-btn--sm" onClick={sampleOnly}
              aria-label={`替 ${pledge.name} 去转 ${fmt(pledge.amount)} 稻米给 ${event.payee.name}`}>
              <Wheat size={18} strokeWidth={1.75} aria-hidden="true" />去转
            </button>
            : <Link to="/me/grains/send" search={{ to: event.payee.handle }} className="xj-btn xj-btn--grain xj-btn--sm"
              aria-label={`替 ${pledge.name} 去转 ${fmt(pledge.amount)} 稻米给 ${event.payee.name}`}>
              <Wheat size={18} strokeWidth={1.75} aria-hidden="true" />去转
            </Link>
          : null}
      </span>
    </div>)}</section>

    {uses ? <>
      <div className="xj-section-title"><h2>钱花在哪</h2><CoopAmount value={uses.total} /></div>
      <section className="xj-card xj-coop-uses">
        <div className="xj-coop-uses__bar" role="img" aria-label={uses.rows.map((row) => `${row.item} ${fmt(row.amount)} 稻米`).join('，')}>
          {uses.rows.map((row) => <span className={`xj-coop-uses__seg xj-coop-uses-c${row.color}`} key={row.item} style={{ flex: `${row.amount} 0 0` }} />)}
        </div>
        <div className="xj-coop-uses__list">
          {uses.rows.map((row) => <div className="xj-coop-uses-row" key={row.item}>
            <i className={`xj-coop-uses-c${row.color}`} aria-hidden="true" />
            <span className="xj-coop-uses-row__name">{row.item}</span>
            <CoopAmount value={row.amount} />
            <span className="pct">{row.pct}%</span>
          </div>)}
        </div>
      </section>
    </> : null}

    <p className="xj-coop-payee">
      <Stamp size={18} strokeWidth={1.75} aria-hidden="true" />
      <span>稻米不经过本站，由 <b>{event.payee.name}</b> 代收，以官网流水为准。</span>
    </p>

    <div className="xj-coop-actions">
      {summary.done
        ? <>
          <button type="button" className="xj-btn xj-btn--primary xj-btn--block" onClick={() => void copy()}>
            <Copy size={20} strokeWidth={1.75} aria-hidden="true" />复制给群里
          </button>
          {event.sample
            ? <button type="button" className="xj-btn xj-btn--text" onClick={sampleOnly}>还想出一份？去转给 {event.payee.name}<ChevronRight size={18} strokeWidth={1.75} aria-hidden="true" /></button>
            : <Link {...sendHref} className="xj-btn xj-btn--text">还想出一份？去转给 {event.payee.name}<ChevronRight size={18} strokeWidth={1.75} aria-hidden="true" /></Link>}
        </>
        : <>
          {event.sample
            ? <button type="button" className="xj-btn xj-btn--grain xj-btn--block" onClick={sampleOnly}>
              <Wheat size={22} strokeWidth={1.75} aria-hidden="true" />我也出一份
            </button>
            : <Link {...sendHref} className="xj-btn xj-btn--grain xj-btn--block">
              <Wheat size={22} strokeWidth={1.75} aria-hidden="true" />我也出一份
            </Link>}
          <button type="button" className="xj-btn xj-btn--secondary xj-btn--block" onClick={() => void copy()}>
            <Copy size={20} strokeWidth={1.75} aria-hidden="true" />复制给群里
          </button>
        </>}
    </div>
    {toastNode}
  </div>
}
