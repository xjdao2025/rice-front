import { describe, expect, it } from 'vitest'

import { BADGE_CATALOG, DEFAULT_BADGE_ID, EXCLUSIVE_BADGE, getBadge } from './catalog'

describe('徽章清单', () => {
  it('第一枚是默认黑猫八爪鱼', () => {
    expect(BADGE_CATALOG[0]).toEqual({
      id: 'blackcat', name: '黑猫八爪鱼', anim: '/badges/blackcat.webp', still: '/badges/blackcat-static.png',
    })
    expect(DEFAULT_BADGE_ID).toBe(BADGE_CATALOG[0].id)
  })

  it('动图是 webp，静图是 png，且都在 /badges/ 下', () => {
    for (const badge of BADGE_CATALOG) {
      expect(badge.anim).toMatch(/^\/badges\/[\w-]+\.webp$/)
      expect(badge.still).toMatch(/^\/badges\/[\w-]+\.png$/)
    }
  })

  it('getBadge 按 id 取，空值或找不到都回默认', () => {
    expect(getBadge('blackcat')).toMatchObject({ name: '黑猫八爪鱼', still: '/badges/blackcat-static.png' })
    for (const id of [undefined, null, '', 'nope']) {
      expect(getBadge(id)).toEqual(BADGE_CATALOG[0])
    }
  })

  it('示例徽章常量值不变', () => {
    expect(EXCLUSIVE_BADGE).toEqual({ name: '黑猫八爪鱼', owner: '辛凯歌', src: '/badges/blackcat.webp' })
  })
})
