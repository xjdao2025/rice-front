import { Button } from '@astryxdesign/core/Button'
import { useState } from 'react'

import { DetailDialog } from '~/components/DetailDialog'
import { beijingDateTimeValue } from '~/lib/date-time'

import './badge-wall.css'

export type Badge = { id: string; name: string; imageUrl?: string; awardedAt: string | null }

// 13 枚勋章里有 3 枚同名（乡建之星），说明按名称索引，11 条覆盖全部 13 枚。
// 文案是本地常量，之后可迁到后端。
const BADGE_NOTES: Record<string, string> = {
  badge: '最早导入的勋章图样，留在墙上做纪念。',
  乡建之星: '在社区里持续出力，被伙伴看见。',
  终身成就: '长期投入乡建，做出长期贡献。',
  '乡建之星“25周年”': '参与乡建 25 周年纪念活动的伙伴。',
  开拓先锋: '最先开始做一件事的人。',
  特殊贡献: '在具体的事上出了关键力气。',
  传播达人: '把乡建的事讲给更多人听。',
  '“思”路行者': '在讨论和思考里带路的人。',
  鼎力支持: '在关键时候给出支持。',
  服务标兵: '为社区里的伙伴跑前跑后。',
  乡建新秀: '刚加入不久就做出了成绩。',
}

export function badgeNote(name: string) {
  return BADGE_NOTES[name] ?? '乡建社区颁发的一枚勋章。'
}

/** 获得时间只到日，按北京时间（与站内其他时间一致）。 */
export function badgeDate(value: string) {
  if (!Number.isFinite(new Date(value).getTime())) return ''
  const [year, month, day] = beijingDateTimeValue(value).slice(0, 10).split('-')
  return `${Number(year)}年${Number(month)}月${Number(day)}日`
}

type BadgeWallProps = { badges: Badge[]; loading: boolean; error?: string; onRetry?: () => void }

export function BadgeWall({ badges, loading, error = '', onRetry }: BadgeWallProps) {
  const [selected, setSelected] = useState<Badge | null>(null)
  const [failedImages, setFailedImages] = useState<string[]>([])
  const owned = badges.filter((badge) => badge.awardedAt).length

  return <section className="content-card badge-wall" aria-label="勋章">
    <h2>勋章{badges.length ? ` (${owned}/${badges.length})` : ''}</h2>
    {error ? <p className="badge-wall-error" role="alert">没加载出来。
        <Button label="重试" variant="ghost" size="sm" onClick={onRetry} />
      </p>
      : loading ? <div className="badge-wall-skeleton" role="status" aria-label="正在加载勋章" />
      : badges.length === 0 ? <p className="badge-wall-empty">还没有勋章。</p>
      : <div className="badge-row">
        {badges.map((badge) => {
          const initial = Array.from(badge.name.trim())[0] ?? '勋'
          // 勋章原图单张 0.3–1.4 MB（接口实测），只给已获得的拉图；没获得的用灰底 + 名字首字。
          const imageUrl = badge.awardedAt && badge.imageUrl && !failedImages.includes(badge.id) ? badge.imageUrl : ''
          const mark = <span>
            {imageUrl
              ? <img src={imageUrl} alt="" onError={() => setFailedImages((ids) => [...ids, badge.id])} />
              : initial}
          </span>
          return badge.awardedAt
            ? <button type="button" className="badge-dot" key={badge.id} title={badge.name}
              aria-label={`${badge.name}，查看勋章`} onClick={() => setSelected(badge)}>{mark}</button>
            : <span className="badge-dot badge-dot--locked" key={badge.id} role="img"
              aria-label={`${badge.name}，还没获得`} title={`${badge.name}（还没获得）`}>{mark}</span>
        })}
      </div>}
    {selected && <DetailDialog title={selected.name} onClose={() => setSelected(null)}>
      <div className="business-panel form-stack">
        <p>{badgeNote(selected.name)}</p>
        <p className="muted">{selected.awardedAt ? `获得于 ${badgeDate(selected.awardedAt)}` : '还没获得'}</p>
      </div>
    </DetailDialog>}
  </section>
}
