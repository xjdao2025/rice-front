import { Link } from '@tanstack/react-router'
import { ChevronRight } from 'lucide-react'

import { SampleTag } from '~/components/SampleTag'

import type { NodeNeed } from './profile'

/** 节点详情「我们缺人」卡：需求一句 + 想找会（tags 徽章）+ 提供 + 「看看谁想来」。 */
export function NodeNeedCard({ need }: { need: NodeNeed }) {
  return <section className="xj-card xj-need-card">
    <div className="xj-need-card__head">
      <h2>我们缺人</h2>
      <SampleTag />
    </div>
    <p className="xj-need-card__demo">示例数据，不是该节点发布的招人</p>
    <p className="xj-need-card__text">{need.text}</p>
    <div className="xj-need-tags">想找会{need.tags.map((tag) => <span key={tag} className="xj-badge xj-badge--neutral">{tag}</span>)}</div>
    <p className="xj-need-card__provide">提供 {need.provide} · {need.stay}</p>
    <Link to="/alliance/youth" search={{ as: need.node_id }} className="xj-btn xj-btn--secondary xj-btn--block">
      看看谁想来<ChevronRight size={18} strokeWidth={1.75} aria-hidden="true" />
    </Link>
  </section>
}
