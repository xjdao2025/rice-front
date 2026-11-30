import { GraduationCap, HandHeart, Scissors, Sprout, Store, type LucideIcon } from 'lucide-react'

import { PriceTag } from '~/components/PriceTag'

import type { MyStallItem, StallCategory } from './my-stalls'

// 自己的摊位卡。整卡不可点（不是 xj-card--press），只有「撤下」能点；
// 左边 4px 强调竖条用已有的 xj-card__bar + data-confirmed="true"。
// 「摆上」时带 data-placed，落下 + 价格签盖印 + 底色回退由 market.css 的动画负责。
const CATEGORY_ICON: Record<StallCategory, LucideIcon> = {
  craft: Scissors,
  course: GraduationCap,
  service: HandHeart,
  farm: Sprout,
  other: Store,
}

export function MyStallCard({ item, placed = false, onRemove }: { item: MyStallItem; placed?: boolean; onRemove: () => void }) {
  const Icon = CATEGORY_ICON[item.category] ?? Store
  return <div className="xj-card xj-stall-mine" data-confirmed="true" data-placed={placed ? true : undefined}>
    <span className="xj-card__bar" aria-hidden="true" />
    <div className="xj-exchange-trade__head">
      <span className="xj-exchange-trade__icon"><Icon size={22} strokeWidth={1.75} aria-hidden="true" /></span>
      <span className="xj-exchange-trade__titles">
        <span className="xj-exchange-trade__title-row">
          <span className="xj-exchange-trade__title">{item.title}</span>
          <span className="xj-badge xj-badge--tint">我的</span>
        </span>
        <span className="xj-exchange-trade__meta">{item.meta}</span>
      </span>
    </div>
    <div className="xj-exchange-trade__foot">
      <PriceTag amount={item.price} />
      <button type="button" className="xj-btn xj-btn--text" onClick={onRemove}>撤下</button>
    </div>
    {item.note ? <span className="xj-exchange-trade__note">{item.note}</span> : null}
  </div>
}
