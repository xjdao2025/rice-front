import { Link } from '@tanstack/react-router'
import { CalendarX, ChevronLeft, ChevronRight, MessageSquareText, Newspaper, Share2 } from 'lucide-react'

import { SampleTag } from '~/components/SampleTag'

import type { Daily } from './data'

import { DailyRef } from './DailyRef'
import { parseDailyDate, shortDate } from './format'
import { PosterButton } from './PosterButton'
import { useShareToPlaza } from './share'
import './daily.css'

export type DailyPageProps = {
  date: string
  /** 这一天的日报；URL 日期没有对应 JSON 时为 null */
  day: Daily | null
  prev: string | null
  next: string | null
  latest: string | null
}

const NAV_ICON = { strokeWidth: 1.75, 'aria-hidden': true } as const

function NavIcon({ to, label, disabled, Icon }: { to: string | null; label: string; disabled: boolean; Icon: typeof ChevronLeft }) {
  if (!to) return <button type="button" className="xj-daily-nav-icon" disabled aria-label={label}><Icon {...NAV_ICON} /></button>
  return <Link className="xj-daily-nav-icon" to="/daily/$date" params={{ date: to }} aria-label={label}><Icon {...NAV_ICON} /></Link>
}

export function DailyPage({ date, day, prev, next, latest }: DailyPageProps) {
  const parsed = parseDailyDate(date)
  const share = useShareToPlaza()
  const notFound = !day

  return <div className="page xj-daily-page">
    <header className="xj-daily-masthead xj-rise-in">
      <div className="xj-daily-brand"><Newspaper strokeWidth={1.75} aria-hidden="true" />乡建日报{day ? ` · ${day.nodes} 个节点` : ''}{day?.sample ? <SampleTag /> : null}</div>
      <div className="xj-daily-rule" aria-hidden="true" />
      <div className="xj-daily-headrow">
        <div className="xj-daily-dateline">
          <span className="xj-daily-day">{parsed ? parsed.day : date}</span>
          <div className="xj-daily-datemeta">
            <b>{parsed ? `${parsed.month}月 · ${parsed.weekday}` : '\u00a0'}</b>
            <span>{parsed?.year ?? ''}</span>
          </div>
          {!notFound ? <div className="xj-daily-navs">
            <NavIcon to={prev} label={prev ? `上一期 ${shortDate(prev)}` : '已经是第一期'} disabled={!prev} Icon={ChevronLeft} />
            <NavIcon to={next} label={next ? `下一期 ${shortDate(next)}` : '还没有下一期'} disabled={!next} Icon={ChevronRight} />
          </div> : null}
        </div>
        {!notFound ? <>
          {day.empty ? <p className="xj-daily-empty-text">{day.empty_text ?? '今天没有新动态'}</p> : (
            <div className="xj-daily-ledger">
              {day.ledger?.map((cell) => <div key={cell.label}><b>{cell.value}{cell.of ? <small>/{cell.of}</small> : null}</b><span>{cell.label}</span></div>)}
            </div>
          )}
        </> : null}
      </div>
    </header>

    {notFound ? (
      <div className="xj-daily-missing xj-rise-in" role="status">
        <CalendarX strokeWidth={1.75} aria-hidden="true" />
        <p className="xj-daily-missing__title">这一天没有日报。</p>
        {latest ? <Link className="xj-btn xj-btn--primary" to="/daily/$date" params={{ date: latest }}>看最新一期</Link> : null}
      </div>
    ) : <>
      <section className="xj-daily-overview xj-rise-in" aria-label="总览">
        <h2>总览</h2>
        {day.overview.intro ? <p>{day.overview.intro}</p> : null}
        {day.overview.list?.length ? <ul>{day.overview.list.map((line, index) => <li key={index}>{line}</li>)}</ul> : null}
        {day.overview.outro ? <p>{day.overview.outro}</p> : null}
      </section>

      <div className="xj-daily-segs">
        {day.segments.map((segment, index) => <article className="xj-daily-seg xj-rise-in" style={{ animationDelay: `${Math.min(index, 4) * 60}ms` }} key={`${segment.node.id ?? segment.node.name}-${index}`}>
          <header className="xj-daily-seg-head">
            <span className="xj-daily-seg-no">{String(index + 1).padStart(2, '0')}</span>
            <h2 className="xj-daily-seg-name">{segment.node.name}</h2>
            {segment.node.id ? <Link className="xj-btn xj-btn--text xj-daily-seg-node" to="/nodes/$nodeId" params={{ nodeId: segment.node.id }}>节点 <ChevronRight strokeWidth={1.75} aria-hidden="true" /></Link> : null}
          </header>
          {segment.items.map((item, itemIndex) => <div className="xj-daily-item" key={itemIndex}>
            <h3 className="xj-daily-item-title">{item.text}</h3>
            {item.ref ? <DailyRef ref={item.ref} /> : null}
          </div>)}
          {segment.chats.length ? <div className="xj-daily-chat">
            <div className="xj-daily-chat-head"><MessageSquareText strokeWidth={1.75} aria-hidden="true" />群里在说 · {segment.chats.length} 条</div>
            {segment.chats.map((chat, chatIndex) => <blockquote key={chatIndex}>{chat}</blockquote>)}
          </div> : segment.node.id ? <p className="xj-daily-foot">今天没有群消息</p> : null}
        </article>)}
      </div>

      <div className="xj-daily-actions xj-daily-actions--poster xj-rise-in">
        <div className="xj-daily-share-row">
          <PosterButton day={day} />
          <button type="button" className="xj-btn xj-btn--secondary xj-btn--lg xj-daily-share" onClick={() => void share(day.share_text)}>
            <Share2 strokeWidth={1.75} aria-hidden="true" />分享到广场
          </button>
        </div>
        <div className="xj-daily-pager">
          {prev ? <Link className="xj-btn xj-btn--secondary" to="/daily/$date" params={{ date: prev }}><b>‹ 上一期</b><span>{shortDate(prev)}</span></Link>
            : <button type="button" className="xj-btn xj-btn--secondary" disabled><b>‹ 上一期</b><span>还没有</span></button>}
          {next ? <Link className="xj-btn xj-btn--secondary" to="/daily/$date" params={{ date: next }}><b>下一期 ›</b><span>{shortDate(next)}</span></Link>
            : <button type="button" className="xj-btn xj-btn--secondary" disabled><b>下一期 ›</b><span>还没有</span></button>}
        </div>
      </div>
    </>}
  </div>
}
