import { Link } from '@tanstack/react-router'
import { ChevronRight, HandHelping, HeartHandshake, Newspaper, Wheat } from 'lucide-react'
import { useEffect, useState } from 'react'

import { SampleTag } from '~/components/SampleTag'
import { getExchangeSummary } from '~/features/alliance/ExchangePage'
import { loadDaily, loadDailyDates, type Daily } from '~/features/daily/data'
import { latestDailyDate, stampLabel, todayLabel } from '~/features/daily/format'
import { loadHelp } from '~/features/tasks/help'
import { useThanksCount } from '~/features/thanks/store'

import './today.css'

// 首页「今日乡建」：一个日报通栏（左日期印、右头条）+ 三个小格（谢谢卡 / 求助 / 乡建市集）。
// 日报、求助是打包进来的 JSON，同步读；谢谢卡数走 thanks store（JSON + 本机新建 − 本机删除）；
// 「乡建市集」的数和 /alliance/exchange 用同一个服务端函数，挂载后取，取不到仍显示「去看看」。

/** 首页「乡建市集」的条数：与 /alliance/exchange 同一个服务端函数；失败静默返回 null，格子写「去看看」。 */
export async function loadExchangeTodayCount(): Promise<number | null> {
  try {
    const summary = await getExchangeSummary()
    return typeof summary?.total === 'number' && Number.isFinite(summary.total) ? summary.total : null
  } catch {
    return null
  }
}

export type TodayCell = { key: 'thanks' | 'help' | 'exchange'; label: string; unit: string; count: number | null; zero: string }
export type TodayDaily = { date: string; stamp: { day: string; label: string }; meta: string; headline: string | null }

/** 最新一期：日期最大且不是空日报；全是空的取日期最大的一份。 */
export function latestTodayDaily(dates: string[] = loadDailyDates()): Daily | null {
  const days = dates.flatMap((date) => { const day = loadDaily(date); return day ? [day] : [] })
  const latest = latestDailyDate(days)
  return latest ? loadDaily(latest) : null
}

/** 日报格的三行文字：日期印、第二行计数、头条。 */
export function dailySummary(day: Daily): TodayDaily {
  const dayNumber = Number(day.date.slice(8, 10))
  const meta = day.empty
    ? '这天没有新动态'
    : day.stats
      ? `${day.stats.active_nodes > 0 ? `${day.stats.active_nodes} 个节点有动态` : '群里有动态'} · ${day.stats.total} 条`
      : `${day.counts.segments} 个节点有动态 · ${day.counts.items} 条`
  return {
    date: day.date,
    stamp: { day: String(dayNumber), label: stampLabel(day.date) },
    meta,
    headline: day.empty ? null : (day.headline ?? null),
  }
}

/** 三小格的数：有数就显示「数字 + 单位」；0 显示各自的空话（谢谢卡「还没有」、求助「都帮完了」）；拿不到显示「去看看」。 */
export function todayCells(thanksCount: number | null, helpCount: number | null, exchangeCount: number | null = null): TodayCell[] {
  return [
    { key: 'thanks', label: '谢谢卡', unit: '张', count: thanksCount, zero: '还没有' },
    { key: 'help', label: '求助', unit: '条', count: helpCount, zero: '都帮完了' },
    { key: 'exchange', label: '乡建市集', unit: '样', count: exchangeCount, zero: '去看看' },
  ]
}

function CellText({ cell }: { cell: TodayCell }) {
  if (cell.count === null) return <span className="xj-today-fallback">去看看</span>
  if (cell.count === 0) return <span className="xj-today-fallback is-zero">{cell.zero}</span>
  return <span className="xj-today-num">{cell.count}<span className="xj-today-unit">{cell.unit}</span></span>
}

const CELL_ICONS = { thanks: HeartHandshake, help: HandHelping, exchange: Wheat } as const

/** 纯展示：容器取好的「乡建市集」条数传进来，测试直接渲染这一层。 */
export function TodayRuralCardView({ exchangeCount }: { exchangeCount: number | null }) {
  const thanksCount = useThanksCount()
  const day = latestTodayDaily()
  const help = loadHelp()
  const cells = todayCells(thanksCount, help.length, exchangeCount)
  const summary = day ? dailySummary(day) : null
  const isSample = !!day?.sample || help.some((item) => item.sample)

  return <section className="xj-today xj-rise-in" aria-labelledby="today-title">
    <div className="xj-today-head">
      <h2 className="xj-today-title" id="today-title">今日乡建</h2>
      {isSample ? <SampleTag /> : null}
      <span className="xj-today-date">{todayLabel()}</span>
    </div>
    <div className="xj-today-grid">
      {summary ? (
        <Link className="xj-today-cell xj-today-daily" to="/daily/$date" params={{ date: summary.date }}
          aria-label={`乡建日报，${summary.stamp.label.split(' ')[0]}${summary.stamp.day}日，${summary.meta}${summary.headline ? `，${summary.headline}` : ''}`}>
          <span className="xj-today-stamp" aria-hidden="true"><b>{summary.stamp.day}</b><small>{summary.stamp.label}</small></span>
          <span className="xj-today-daily-body">
            <span className="xj-today-name"><Newspaper strokeWidth={1.75} aria-hidden="true" />乡建日报</span>
            <span className="xj-today-daily-meta">{summary.meta}</span>
            {summary.headline ? <span className="xj-today-headline">{summary.headline}</span> : null}
          </span>
          <ChevronRight className="xj-today-chevron" strokeWidth={1.75} aria-hidden="true" />
        </Link>
      ) : (
        // 一份日报都没有：日报格仍在，链到日报列表，保证四格位置固定
        <Link className="xj-today-cell xj-today-daily" to="/daily" aria-label="乡建日报，去看看">
          <span className="xj-today-stamp" aria-hidden="true"><b>—</b><small>日报</small></span>
          <span className="xj-today-daily-body">
            <span className="xj-today-name"><Newspaper strokeWidth={1.75} aria-hidden="true" />乡建日报</span>
            <span className="xj-today-daily-meta xj-today-fallback">去看看</span>
          </span>
        </Link>
      )}
      {cells.map((cell) => {
        const Icon = CELL_ICONS[cell.key]
        const ariaLabel = cell.count === null || cell.count === 0 ? `${cell.label}，${cell.count === null ? '去看看' : cell.zero}` : `${cell.label} ${cell.count} ${cell.unit}`
        const className = `xj-today-cell${cell.key === 'exchange' ? ' xj-today-cell--grain' : ''}`
        const body = <><Icon strokeWidth={1.75} aria-hidden="true" /><span className="xj-today-name">{cell.label}</span><CellText cell={cell} /></>
        if (cell.key === 'thanks') return <Link key={cell.key} className={className} to="/thanks" aria-label={ariaLabel}>{body}</Link>
        if (cell.key === 'help') return <Link key={cell.key} className={className} to="/tasks" search={{ tab: 'help' }} aria-label={ariaLabel}>{body}</Link>
        return <Link key={cell.key} className={className} to="/alliance/exchange" aria-label={ariaLabel}>{body}</Link>
      })}
    </div>
  </section>
}

/** 容器：挂载后取「乡建市集」的条数（服务端函数），失败保持 null——格子写「去看看」，入口照样能点。 */
export default function TodayRuralCard() {
  const [exchangeCount, setExchangeCount] = useState<number | null>(null)
  useEffect(() => {
    let active = true
    void loadExchangeTodayCount().then((count) => { if (active) setExchangeCount(count) })
    return () => { active = false }
  }, [])
  return <TodayRuralCardView exchangeCount={exchangeCount} />
}
