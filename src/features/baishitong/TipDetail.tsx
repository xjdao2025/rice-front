import { Link } from '@tanstack/react-router'
import { ChevronRight, Home, ThumbsUp, Wheat } from 'lucide-react'

import { Avatar } from '~/components/Avatar'
import { useToast } from '~/components/Toast'
import type { Tip } from './data'

import { baishitongStore, tipTime, useLocalUseful } from './local'
import { TipCard } from './TipCard'

const SAMPLE_SEND_TOAST = '这是示例，不会真的转出'

/** 经验卡详情：完整做法 + 谁分享的 + 这条有用 + 送稻米。
 *  不在这里重复节点的电话、微信，只给节点名和「去节点页看看」。 */
export function TipDetail({ tip }: { tip: Tip }) {
  const usefulSet = useLocalUseful()
  const mine = usefulSet.has(tip.id)
  const useful = tip.useful + (mine ? 1 : 0)
  const { toast, toastNode } = useToast()

  return <div className="page">
    <TipCard tip={tip} variant="detail" />
    {tip.source?.url ? <p className="xj-bst-source">出处：<a className="xj-link" href={tip.source.url}>{tip.source.label}</a></p> : null}
    <div className="xj-section-title"><h2>谁分享的</h2></div>
    <div className="xj-card">
      <div className="xj-bst-author">
        <span className="xj-bst-author__avatar"><Avatar name={tip.author.name} /></span>
        <span className="xj-bst-author__body">
          <span className="xj-bst-author__name">{tip.author.name}</span>
          <span className="xj-bst-author__handle">{tip.node.name} · {tipTime(tip.created_at)}</span>
        </span>
      </div>
      {tip.node.id && <Link className="xj-menu-row xj-bst-node-row" to="/nodes/$nodeId" params={{ nodeId: tip.node.id }}>
        <span className="xj-menu-row__icon"><Home strokeWidth={1.75} aria-hidden="true" /></span>
        <span className="xj-menu-row__title">去节点页看看</span>
        <ChevronRight strokeWidth={1.75} aria-hidden="true" />
      </Link>}
    </div>

    <div className="xj-detail-actions">
      <button type="button" className="xj-btn xj-btn--secondary xj-btn--block xj-useful-btn" aria-pressed={mine} onClick={() => baishitongStore.toggleUseful(tip.id)}>
        <ThumbsUp strokeWidth={1.75} aria-hidden="true" />{mine ? `已觉得有用（${useful}）` : `这条有用（${useful}）`}
      </button>
      {tip.sample
        ? <button type="button" className="xj-btn xj-btn--grain xj-btn--block" onClick={() => toast(SAMPLE_SEND_TOAST)}><Wheat strokeWidth={1.75} aria-hidden="true" />这条有用，送稻米</button>
        : <Link className="xj-btn xj-btn--grain xj-btn--block" to="/me/grains/send" search={{ to: tip.author.handle }}><Wheat strokeWidth={1.75} aria-hidden="true" />这条有用，送稻米</Link>}
    </div>
    {toastNode}
  </div>
}
