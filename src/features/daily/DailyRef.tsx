import { Link } from '@tanstack/react-router'
import { CalendarDays, ChevronRight, ClipboardList, HeartHandshake, Quote, Wheat } from 'lucide-react'

import { SampleTag } from '~/components/SampleTag'
import type { DailyRef as Ref } from './data'

import { refHeadline } from './format'

/** 引用条去哪：活动 / 任务 → 详情页；谢谢卡 → /thanks#卡 id；帖子 → /posts?uri=。 */
export function refLocation(ref: Ref): { to: string; params?: Record<string, string>; search?: Record<string, string>; hash?: string } {
  switch (ref.type) {
    case 'event': return { to: `/events/${ref.id}` }
    case 'task': return { to: `/tasks/${ref.id}` }
    case 'thanks': return { to: '/thanks', hash: ref.id }
    case 'post': return { to: '/posts', search: { uri: ref.id } }
  }
}

const ICONS = { event: CalendarDays, task: ClipboardList, thanks: HeartHandshake, post: Quote }

function Amount({ value }: { value: number }) {
  return <span className="xj-grain-amount" role="img" aria-label={`${value} 稻米`}>
    <span className="xj-grain-amount__num">{value.toLocaleString('en-US')}</span>
    <Wheat className="xj-wheat" strokeWidth={1.75} aria-hidden="true" />
  </span>
}

/** 四种引用条：图标 + 类型词 + 关键数在第一行，meta 在第二行；整条是 Link。
 *  示例里的活动 / 任务 / 帖子没有对应的线上详情页，只显示不可点；示例谢谢卡照常链到 /thanks 上的示例卡。 */
export function DailyRef({ ref }: { ref: Ref }) {
  const Icon = ICONS[ref.type]
  const className = `xj-ref xj-ref--${ref.type}${ref.closed ? ' is-closed' : ''}`
  const icon = <Icon strokeWidth={1.75} aria-hidden="true" />
  const linked = !ref.sample || ref.type === 'thanks'
  const arrow = <ChevronRight className="xj-ref-arrow" strokeWidth={1.75} aria-hidden="true" />
  // 第一行：类型词 · 动词 + 稻米数额（xj-grain-amount）+ 单位；谢谢卡是「谢谢卡 · 事由」，帖子是「帖子 · 作者」
  const line1 = <span className="xj-ref-line1">
    {ref.type === 'event' ? <>活动 · 报名{ref.amount ? <Amount value={ref.amount} /> : null}</>
      : ref.type === 'task' ? <>任务 · 奖励{ref.amount ? <Amount value={ref.amount} /> : null}{ref.per ? ` /${ref.per}` : null}</>
      : ref.type === 'thanks' ? <>{refHeadline('thanks', undefined, ref.meta[0])}{ref.amount ? <Amount value={ref.amount} /> : null}</>
      : <>{refHeadline('post')} · {ref.author}</>}
    {ref.closed ? <span className="xj-ref-state">{ref.closed}</span> : null}
    {ref.sample ? <SampleTag /> : null}
  </span>
  const second = ref.type === 'thanks' ? [ref.from && ref.to ? `${ref.from} 帮了 ${ref.to}` : '', ...ref.meta.slice(1)].filter(Boolean).join(' · ') : ref.meta.join(' · ')
  const body = <>
    {icon}
    <span className="xj-ref-main">
      {line1}
      {!ref.closed && second ? <span className="xj-ref-line2">{second}</span> : null}
    </span>
    {linked ? arrow : <span aria-hidden="true" />}
  </>

  if (!linked) return <div className={className}>{body}</div>
  switch (ref.type) {
    case 'event': return <Link className={className} to="/events/$eventId" params={{ eventId: ref.id }}>{body}</Link>
    case 'task': return <Link className={className} to="/tasks/$taskId" params={{ taskId: ref.id }}>{body}</Link>
    case 'thanks': return <Link className={className} to="/thanks" hash={ref.id}>{body}</Link>
    case 'post': return <Link className={className} to="/posts" search={{ uri: ref.id }}>{body}</Link>
  }
}
