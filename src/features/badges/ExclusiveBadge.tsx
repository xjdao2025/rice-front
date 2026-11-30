import './badges.css'

import { getBadge, type BadgeItem } from './catalog'

export type ExclusiveBadgeSize = 40 | 64 | 96

export type ExclusiveBadgeProps = {
  size?: ExclusiveBadgeSize
  /** 清单里的徽章 id；不传就是默认黑猫八爪鱼。 */
  badgeId?: string
  /** 已经拿到整条徽章数据时直接传，优先于 badgeId。 */
  badge?: BadgeItem
  showLabel?: boolean
}

/** 圆形头像框 + 可选「专属徽章」文字。谢谢卡页入口只用图（默认不显示文字）。 */
export function ExclusiveBadge({ size = 40, badgeId, badge: given, showLabel = false }: ExclusiveBadgeProps) {
  const badge = given ?? getBadge(badgeId)
  return <span className="xj-exclusive-badge">
    <span className="xj-exclusive-badge__frame" style={{ width: size, height: size }}>
      <img src={badge.anim} width={size} height={size} alt={badge.name} />
    </span>
    {showLabel ? <span className="xj-exclusive-badge__label">专属徽章</span> : null}
  </span>
}
