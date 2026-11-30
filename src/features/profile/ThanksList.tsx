import { Button } from '@astryxdesign/core/Button'
import { Link } from '@tanstack/react-router'

import { Avatar } from '~/components/Avatar'
import { beijingDateTimeValue } from '~/lib/date-time'
import type { Thanks } from './thanks'
import './thanks-list.css'

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR
const BEIJING_OFFSET = 8 * HOUR

/** 7 天内用相对时间，更早显示日期（北京时间）。 */
export function thanksTime(value: string, now = Date.now()) {
  const time = new Date(value).getTime()
  if (!Number.isFinite(time)) return ''
  const diff = now - time
  if (diff >= 0 && diff < MINUTE) return '刚刚'
  if (diff >= 0 && diff < HOUR) return `${Math.floor(diff / MINUTE)} 分钟前`
  if (diff >= 0 && diff < DAY) return `${Math.floor(diff / HOUR)} 小时前`
  if (diff >= 0 && diff < 7 * DAY) return `${Math.floor(diff / DAY)} 天前`
  const [year, month, day] = beijingDateTimeValue(value).slice(0, 10).split('-')
  const thisYear = new Date(now + BEIJING_OFFSET).getUTCFullYear()
  return thisYear === Number(year)
    ? `${Number(month)}月${Number(day)}日`
    : `${Number(year)}年${Number(month)}月${Number(day)}日`
}

type ThanksListProps = {
  items: Thanks[]
  loading: boolean
  error?: string
  limit?: number
  title?: string
  empty?: string
  moreHref?: '/me/grains'
  onRetry?: () => void
}

export function ThanksList({ items, loading, error = '', limit = 3, title = '收到的感谢', empty = '还没有人送过稻米。', moreHref, onRetry }: ThanksListProps) {
  const shown = items.slice(0, limit)
  return <section className="content-card thanks-card" aria-label={title}>
    <h2>{title}</h2>
    {error ? <p className="thanks-error" role="alert">没加载出来。
        <Button label="重试" variant="ghost" size="sm" onClick={onRetry} />
      </p>
      : loading ? <div className="thanks-skeleton" role="status" aria-label={`正在加载${title}`} />
      : shown.length === 0 ? <p className="thanks-empty">{empty}</p>
      : <>
        <ul className="thanks-list">
          {shown.map((item, index) => <li className="thanks-item" key={`${item.at}:${index}`}>
            <Avatar name={item.fromName} />
            <div className="thanks-item-body">
              <p className="thanks-item-head">
                <strong>{item.fromName}</strong>
                <span aria-hidden="true">·</span>
                <time dateTime={item.at}>{thanksTime(item.at)}</time>
              </p>
              <div className="thanks-item-line">
                <p className="thanks-item-memo">{item.memo}</p>
                <span className="thanks-item-amount">{item.amount} 稻米</span>
              </div>
            </div>
          </li>)}
        </ul>
        {moreHref && items.length > shown.length
          ? <Link className="thanks-more" to={moreHref}>查看稻米记录 ›</Link>
          : null}
      </>}
  </section>
}
