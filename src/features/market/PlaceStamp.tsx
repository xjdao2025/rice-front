import { stampText, type NodeProfile } from './profile'

/** 地名戳：普通 56×60（名片里）、小号 44×48（详情页头部）。
 *  province 为空时加 --multi（灰底、浅字，表示「不在一个地方」）。 */
export function PlaceStamp({ profile, size = 'md' }: { profile: NodeProfile; size?: 'md' | 'sm' }) {
  const { top, bottom, multi } = stampText(profile)
  const className = [
    'xj-place-stamp',
    multi ? 'xj-place-stamp--multi' : '',
    size === 'sm' ? 'xj-place-stamp--sm' : '',
  ].filter(Boolean).join(' ')
  return <span className={className} aria-label={top + bottom}>
    <b>{top}</b>
    {bottom ? <small>{bottom}</small> : null}
  </span>
}
