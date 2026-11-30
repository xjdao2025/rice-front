import { useEffect, useState } from 'react'

import { Sheet } from '~/components/Sheet'

import { getUserBadges } from '../profile/api'
import type { Badge } from '../profile/BadgeWall'
import { useStoredSession } from '../session/session'
import { BADGE_CATALOG, DEFAULT_BADGE_ID, EXCLUSIVE_BADGE } from './catalog'
import '../profile/badge-wall.css'
import './badges.css'

export const BADGE_SHEET_LEAD = '以后每个人都会有一枚自己的专属徽章，送稻米时可以挑一枚附上，回执和记录图上都会带着它。'
export const BADGE_SHEET_NOTE = `示例：作者${EXCLUSIVE_BADGE.owner}的黑猫形象。专属徽章目前只在前端展示，还没有接到后端勋章。`

type SheetProps = { onClose: () => void }

/** 专属徽章格：清单里全部徽章，圆头像 + 名字，默认那枚挂个「默认」。 */
export function CatalogBadges() {
  return <div className="xj-badge-sheet-catalog" role="list" aria-label="专属徽章">
    {BADGE_CATALOG.map((badge) => <div className="xj-badge-sheet-item" role="listitem" key={badge.id} data-badge-id={badge.id}>
      <span className="xj-badge-sheet-avatar">
        <img src={badge.anim} alt={badge.name} width={64} height={64} loading="lazy" />
      </span>
      <span className="xj-badge-sheet-name">{badge.name}</span>
      {badge.id === DEFAULT_BADGE_ID ? <span className="xj-badge-sheet-default">默认</span> : null}
    </div>)}
  </div>
}

/** 官方勋章整行：接口返回的就是全集，`awardedAt` 为 null 的灰显；失败时整行不出现。 */
export function OfficialBadgeRow({ badges }: { badges: Badge[] }) {
  const [failed, setFailed] = useState<string[]>([])
  if (!badges.length) return null
  return <div className="xj-badge-sheet-official">
    <h3>官方勋章 <span className="xj-badge-sheet-hint">灰的是还没获得的</span></h3>
    <div className="xj-badge-sheet-dots" role="list" aria-label="官方勋章">
      {badges.map((badge) => {
        const locked = !badge.awardedAt
        const initial = Array.from(badge.name.trim())[0] ?? '勋'
        const imageUrl = badge.imageUrl && !failed.includes(badge.id) ? badge.imageUrl : ''
        return <span className={`badge-dot xj-badge-sheet-dot${locked ? ' xj-badge-sheet-dot--locked' : ''}`}
          key={badge.id} role="listitem" data-awarded={locked ? 'false' : 'true'}
          aria-label={`${badge.name}${locked ? '，还没获得' : ''}`} title={locked ? `${badge.name}（还没获得）` : badge.name}>
          <span>
            {imageUrl ? <img src={imageUrl} alt="" loading="lazy" onError={() => setFailed((ids) => [...ids, badge.id])} /> : initial}
          </span>
        </span>
      })}
    </div>
  </div>
}

/** 拉本人勋章全集；失败就当没有，整行不显示。 */
function OfficialBadges() {
  const { session } = useStoredSession()
  const identifier = session?.user.handle || session?.pds.did || ''
  const [badges, setBadges] = useState<Badge[] | null>(null)
  useEffect(() => {
    if (!identifier) { setBadges([]); return }
    let active = true
    setBadges(null)
    void getUserBadges({ data: { identifier } })
      .then((list) => { if (active) setBadges(list) })
      .catch(() => { if (active) setBadges([]) })
    return () => { active = false }
  }, [identifier])
  if (!badges?.length) return null
  return <OfficialBadgeRow badges={badges} />
}

/** 底部弹层「我的徽章」：全部专属徽章 + 官方勋章全集 + 底部小字。 */
export function ExclusiveBadgeSheet({ onClose }: SheetProps) {
  return <Sheet title="我的徽章" onClose={onClose}>
    <p className="xj-badge-sheet-lead">{BADGE_SHEET_LEAD}</p>
    <CatalogBadges />
    <OfficialBadges />
    <p className="xj-badge-sheet-note">{BADGE_SHEET_NOTE}</p>
  </Sheet>
}
