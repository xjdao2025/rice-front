/**
 * 送稻米时可以附上的专属徽章清单。顺序就是送稻米页和「我的徽章」里的展示顺序，
 * 第一枚是默认选中（黑猫八爪鱼）。以后有新徽章往这里加一行就行。
 *
 * anim 是圆头像用的动图（webp/gif，能直接放进 <img src>），
 * still 是记录图（canvas）用的静图，两枚都要能单独访问。
 */
export type BadgeItem = { id: string; name: string; anim: string; still: string }

export const BADGE_CATALOG: BadgeItem[] = [
  { id: 'blackcat', name: '黑猫八爪鱼', anim: '/badges/blackcat.webp', still: '/badges/blackcat-static.png' },
]

export const DEFAULT_BADGE_ID = 'blackcat'

/** 找不到（或者传空）都回到默认徽章，调用方不用自己兜底。 */
export function getBadge(id?: string | null): BadgeItem {
  return BADGE_CATALOG.find((badge) => badge.id === id) ?? BADGE_CATALOG[0]
}

/** 示例徽章：作者辛凯歌画的黑猫形象，现在只在前端展示（还没接到后端勋章）。 */
export const EXCLUSIVE_BADGE = { name: '黑猫八爪鱼', owner: '辛凯歌', src: '/badges/blackcat.webp' }
