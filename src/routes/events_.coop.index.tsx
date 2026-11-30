import { createFileRoute } from '@tanstack/react-router'

import { listCoop } from '~/features/events/coop-data'
import { CoopList } from '~/features/events/CoopPage'

// 共创列表：数据是打包进来的 content/coop.json，loader 里取一次；
// 静态 JSON，不写加载和出错态，只有空状态。
export const Route = createFileRoute('/events_/coop/')({
  loader: () => listCoop(),
  component: CoopListRoute,
})

function CoopListRoute() {
  return <CoopList events={Route.useLoaderData()} />
}
