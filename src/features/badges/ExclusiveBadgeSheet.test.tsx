import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

// 真实 Sheet 用 createPortal（服务端渲染不支持），这里换成一个平铺的容器，只看内容。
vi.mock('~/components/Sheet', () => ({
  Sheet: ({ title, children }: { title: string; children: React.ReactNode }) => <div data-sheet={title}>{children}</div>,
}))
vi.mock('../session/session', () => ({ useStoredSession: () => ({ session: null }) }))
vi.mock('../profile/api', () => ({ getUserBadges: vi.fn() }))

import type { Badge } from '../profile/BadgeWall'
import { BADGE_CATALOG, DEFAULT_BADGE_ID } from './catalog'
import { BADGE_SHEET_LEAD, BADGE_SHEET_NOTE, ExclusiveBadgeSheet, OfficialBadgeRow } from './ExclusiveBadgeSheet'

const html = () => renderToStaticMarkup(<ExclusiveBadgeSheet onClose={() => undefined} />)
const videos = (markup: string) => markup.match(/<video[^>]*>/g) ?? []
const items = (markup: string) => markup.match(/data-badge-id=/g) ?? []

/** 照后端形状造 13 枚：3 枚获得，10 枚没获得。 */
const official: Badge[] = Array.from({ length: 13 }, (_, index) => ({
  id: `badge-${index + 1}`,
  name: `官方勋章${index + 1}`,
  imageUrl: `/badges/official-${index + 1}.jpg`,
  awardedAt: index < 3 ? `2026-11-0${index + 1}T03:00:00Z` : null,
}))

describe('ExclusiveBadgeSheet', () => {
  it('标题改成「我的徽章」，说明和小字都还在', () => {
    const markup = html()
    expect(markup).toContain('data-sheet="我的徽章"')
    expect(markup).not.toContain('data-sheet="专属徽章"')
    expect(markup).toContain(BADGE_SHEET_LEAD)
    expect(markup).toContain(BADGE_SHEET_NOTE)
  })

  it('专属徽章格 = 清单全部，名字和默认标记都在', () => {
    const markup = html()
    expect(items(markup)).toHaveLength(BADGE_CATALOG.length)
    for (const badge of BADGE_CATALOG) {
      expect(markup).toContain(`src="${badge.anim}"`)
      expect(markup).toContain(badge.name)
    }
    // 「默认」只标一次，标在默认那枚上
    expect(markup.match(/xj-badge-sheet-default/g) ?? []).toHaveLength(1)
    expect(markup).toContain(`data-badge-id="${DEFAULT_BADGE_ID}"`)
  })

  it('不放视频', () => {
    expect(videos(html())).toHaveLength(0)
  })

  it('没登录 / 没拿到勋章时官方勋章整行不显示', () => {
    expect(html()).not.toContain('官方勋章')
  })
})

describe('OfficialBadgeRow', () => {
  it('13 枚全展示，没获得的挂灰显类名', () => {
    const markup = renderToStaticMarkup(<OfficialBadgeRow badges={official} />)
    expect(markup.match(/role="listitem"/g) ?? []).toHaveLength(13)
    expect(markup.match(/xj-badge-sheet-dot--locked/g) ?? []).toHaveLength(10)
    expect(markup.match(/data-awarded="false"/g) ?? []).toHaveLength(10)
    expect(markup.match(/data-awarded="true"/g) ?? []).toHaveLength(3)
    expect(markup).toContain('灰的是还没获得的')
    // 图片全给了（本地图小），灰的是用 CSS 去色，不是不加载
    expect(markup).toContain('src="/badges/official-1.jpg"')
  })

  it('空列表不渲染', () => {
    expect(renderToStaticMarkup(<OfficialBadgeRow badges={[]} />)).toBe('')
  })
})
