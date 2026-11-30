import { Link } from '@tanstack/react-router'
import { ThumbsUp } from 'lucide-react'
import type { ReactNode } from 'react'

import type { Tip } from './data'
import { tipTime, useLocalUseful } from './local'
import './baishitong.css'

// 经验卡：一页装订进账本的经验。列表 / 详情 / 草稿三种外观共用同一张卡，
// 列表卡整卡可点进详情；草稿卡没有装订孔、订口是浅线，装订后 data-bound 变 true。

function highlight(text: string, hits?: string[]): ReactNode {
  if (!hits?.length) return text
  const set = new Set(hits)
  const re = new RegExp(`(${hits.map((h) => h.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'g')
  return text.split(re).map((part, index) => set.has(part) ? <mark key={index} className="xj-tip-hit">{part}</mark> : part)
}

export type TipCardProps = {
  tip: Tip
  variant?: 'list' | 'detail' | 'draft'
  hits?: string[]
  arrive?: boolean
  /** 草稿卡：装订那一刻加上的 is-binding，播一次装订动效。 */
  binding?: boolean
  /** 草稿卡：是否已装订（data-bound）。列表 / 详情恒为 true。 */
  bound?: boolean
}

export function TipCard({ tip, variant = 'list', hits, arrive, binding, bound }: TipCardProps) {
  const usefulSet = useLocalUseful()
  const mine = usefulSet.has(tip.id)
  const useful = tip.useful + (mine ? 1 : 0)
  const steps = variant === 'list' ? tip.steps.slice(0, 2) : tip.steps
  const isBound = variant === 'draft' ? !!bound : true

  let badge: ReactNode = null
  if (variant === 'draft') {
    badge = isBound
      ? <span className="xj-badge xj-badge--tint xj-rise-in" style={{ animationDelay: '360ms' }}>已收进百事通</span>
      : <span className="xj-badge xj-badge--neutral">草稿</span>
  } else if (tip.sample) {
    badge = <span className="xj-sample-tag">示例</span>
  }

  const who = tip.source?.label ? `出处：${tip.source.label}` : `${tip.author.name} · ${tipTime(tip.created_at)}`

  const cls = ['xj-card', 'xj-tip']
  if (variant === 'list') cls.push('xj-card--press')
  if (variant === 'detail') cls.push('xj-tip--detail')
  if (arrive) cls.push('xj-rise-in', 'xj-arrive')
  if (binding) cls.push('is-binding')

  const body = <>
    <span className="xj-tip__hole" aria-hidden="true" />
    <span className="xj-tip__hole" aria-hidden="true" />
    <div className="xj-tip__head"><h3 className="xj-tip__q">{highlight(tip.question, hits)}</h3>{badge}</div>
    <div className="xj-tip__meta"><span className="xj-badge xj-badge--tint">{tip.category}</span><span>{tip.node.name}</span></div>
    {variant === 'detail' && <>
      <div className="xj-tip__tags">{tip.tags.map((tag) => <span key={tag} className="xj-badge xj-badge--neutral">#{tag}</span>)}</div>
      <p className="xj-tip__sec">怎么做</p>
    </>}
    <ol className="xj-tip__steps">{steps.map((step, index) => <li key={index}>{highlight(step, hits)}</li>)}</ol>
    {variant === 'list' && tip.steps.length > 2 && <p className="xj-tip__more">还有 {tip.steps.length - 2} 步</p>}
    {variant === 'detail'
      ? <><p className="xj-tip__sec">什么情况适用</p><p className="xj-tip__fit-detail">{tip.fit}</p></>
      : <p className="xj-tip__fit">适用：{highlight(tip.fit, hits)}</p>}
    {variant === 'draft' && <div className="xj-tip__tags">{tip.tags.map((tag) => <span key={tag} className="xj-badge xj-badge--neutral">#{tag}</span>)}</div>}
    {variant !== 'draft' && <div className="xj-tip__foot"><span>{who}</span><span className="xj-tip__useful" data-mine={mine || undefined}><ThumbsUp strokeWidth={1.75} aria-hidden="true" />{useful} 有用</span></div>}
  </>

  if (variant === 'list') {
    return <Link
      to="/alliance/baishitong/$id"
      params={{ id: tip.id }}
      className={cls.join(' ')}
      data-bound="true"
      aria-label={`经验：${tip.question}，来自${tip.node.name}，${useful} 人说有用`}
    >{body}</Link>
  }
  return <article className={cls.join(' ')} data-bound={isBound ? 'true' : 'false'}>{body}</article>
}
