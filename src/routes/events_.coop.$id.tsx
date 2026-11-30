import { createFileRoute } from '@tanstack/react-router'

import { getCoop } from '~/features/events/coop-data'
import { CoopDetail } from '~/features/events/CoopPage'

// 共创详情：id 不存在时 loader 返回 null，页面显示「没找到这个共创活动」，不抛 404。
export const Route = createFileRoute('/events_/coop/$id')({
  loader: ({ params }) => getCoop({ data: { id: params.id } }),
  component: CoopDetailRoute,
})

function CoopDetailRoute() {
  return <CoopDetail event={Route.useLoaderData()} />
}
