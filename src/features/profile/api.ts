import { createServerFn } from '@tanstack/react-start'

import { publicAttachmentUrl } from '~/lib/attachments'
import { backendData } from '~/lib/http'
import { id, object } from '~/lib/validation'
import type { Badge } from './BadgeWall'

type RawBadge = { id?: unknown; name?: unknown; image?: { url?: unknown } | null; awarded_at?: unknown }

/**
 * 勋章墙要连没获得的也列出来，所以拿接口里的全集，`awarded_at` 为 null 就是没获得。
 * 字段缺一个就丢掉这枚，不让半条数据渲染成空圆点。
 */
export function normalizeBadges(raw: unknown): Badge[] {
  if (!Array.isArray(raw)) return []
  return raw.flatMap((item) => {
    const badge = (item ?? {}) as RawBadge
    if (typeof badge.id !== 'string' || typeof badge.name !== 'string') return []
    const url = typeof badge.image?.url === 'string' ? badge.image.url : ''
    return [{
      id: badge.id,
      name: badge.name,
      ...(url ? { imageUrl: publicAttachmentUrl(url) } : {}),
      awardedAt: typeof badge.awarded_at === 'string' ? badge.awarded_at : null,
    }]
  })
}

/** 勋章全集 + 本人已获得的集合，公开接口。 */
export const getUserBadges = createServerFn({ method: 'POST' })
  .validator(object({ identifier: id }))
  .handler(async ({ data }) => normalizeBadges(
    await backendData<unknown>(`/api/users/${encodeURIComponent(data.identifier)}/badges`),
  ))
