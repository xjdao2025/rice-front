import { Link } from '@tanstack/react-router'
import { Check, ChevronRight, Copy, Wheat } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { SampleTag } from '~/components/SampleTag'
import { useToast } from '~/components/Toast'
import { loadRelays } from './data'
import './relay.css'

import { RelaySpike, RelayStrip } from './RelaySpike'
import { relayShareText, relayStats, type Relay } from './relay'

function monthDay(iso: string): string {
  const [, m, d] = iso.split('-')
  return `${Number(m)}月${Number(d)}日`
}

/** 乡建页「善意接力」细行：整行 Link + 迷你穗 3 粒 + 条数。 */
export function RelayEntry() {
  const relays = loadRelays()
  const first = relays[0]
  return <Link to="/relay" className="xj-today-relay" aria-label={`善意接力，${relays.length} 条`}>
    {first && <RelayStrip steps={first.steps.slice(0, 3)} mini />}
    <span className="xj-today-relay__text">善意接力 <small>· {relays.length} 条在传</small></span>
    <ChevronRight strokeWidth={1.75} aria-hidden="true" />
  </Link>
}

/** 接力列表：标题 + 副标题 + 3 张链卡（按最后一棒倒序，loader 已排好）+ 页脚。 */
export function RelayListPage({ relays }: { relays: Relay[] }) {
  return <div className="page">
    <h1 className="xj-relay-list-head">善意接力</h1>
    <p className="xj-page-sub">收到的好意，传给下一个人。<br />不用还，也不用急。</p>
    <div className="xj-card-stack">
      {relays.map((relay) => {
        const stats = relayStats(relay)
        return <Link key={relay.id} to="/relay/$id" params={{ id: relay.id }} className="xj-card xj-card--press xj-relay-card">
          <p className="xj-relay-card__title"><span>{relay.title}</span>{relay.sample && <SampleTag />}</p>
          <RelayStrip steps={relay.steps} />
          <p className="xj-relay-card__origin">{relay.origin}</p>
          <p className="xj-relay-card__meta">{stats.legs} 棒 · {stats.nodes} 个节点 · 最近一棒 {monthDay(stats.lastAt)}</p>
        </Link>
      })}
    </div>
    <p className="xj-foot-note">实心米粒：送了稻米。空心：帮了忙。</p>
  </div>
}

/** 接力链详情：返回 + 标题 + origin + 账目三栏 + 起点节点 + 稻穗 + 两个按钮 + 页脚。 */
export function RelayDetailPage({ relay }: { relay: Relay }) {
  const stats = relayStats(relay)
  const [copied, setCopied] = useState(false)
  const copyTimer = useRef<number | null>(null)
  const { toast, toastNode } = useToast()
  useEffect(() => () => { if (copyTimer.current) window.clearTimeout(copyTimer.current) }, [])
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(relayShareText(relay))
      setCopied(true)
      if (copyTimer.current) window.clearTimeout(copyTimer.current)
      copyTimer.current = window.setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
      toast('没复制成功，长按文字手动复制', 'error')
    }
  }
  return <div className="page">
    <h1 className="xj-relay-head__title">善意接力</h1>
    <p className="xj-relay-detail-title"><span>{relay.title}</span>{relay.sample && <SampleTag />}</p>
    <p className="xj-relay-origin-text">{relay.origin}</p>
    <div className="xj-relay-ledger">
      <div><b>{stats.legs}<small>棒</small></b><span>走了几棒</span></div>
      <div><b>{stats.nodes}<small>个</small></b><span>经过节点</span></div>
      <div><b>{stats.days}<small>天</small></b><span>走了多久</span></div>
    </div>
    <div className="xj-relay-origin"><span className="xj-badge xj-badge--tint">{relay.steps[0].from.node}</span></div>
    <RelaySpike relay={relay} />
    <div className="xj-relay-actions">
      <Link to="/me/grains/send" className="xj-btn xj-btn--grain xj-btn--block"><Wheat strokeWidth={1.75} aria-hidden="true" />我也传一棒</Link>
      <button type="button" className="xj-btn xj-btn--secondary xj-btn--block xj-copy-btn" data-copied={copied || undefined} onClick={() => void copy()}>
        {copied ? <Check key="ok" className="xj-copy-btn__check" strokeWidth={1.75} aria-hidden="true" /> : <Copy key="copy" strokeWidth={1.75} aria-hidden="true" />}
        {copied ? '已复制，去微信粘贴' : '复制到微信群'}
      </button>
      <span className="xj-sr-only" aria-live="polite">{copied ? '已复制' : ''}</span>
    </div>
    <p className="xj-foot-note xj-foot-note--tight">想接的时候再接，不接也很好。</p>
    {toastNode}
  </div>
}
