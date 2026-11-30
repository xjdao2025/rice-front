import { createFileRoute } from '@tanstack/react-router'

import { listRelays } from '~/features/relay/data'
import { RelayListPage } from '~/features/relay/RelayPages'

// 善意接力列表：loader 一次取回按最后一棒倒序的示例链。
export const Route = createFileRoute('/relay/')({
  loader: async () => ({ relays: await listRelays() }),
  component: RelayListRoute,
})

function RelayListRoute() {
  const { relays } = Route.useLoaderData()
  return <RelayListPage relays={relays} />
}
