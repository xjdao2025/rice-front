import { createFileRoute, notFound } from '@tanstack/react-router'

import { getRelay } from '~/features/relay/data'
import { RelayDetailPage } from '~/features/relay/RelayPages'

// 接力链详情：loader 取单条，找不到抛 notFound。
export const Route = createFileRoute('/relay/$id')({
  loader: async ({ params }) => {
    const relay = await getRelay({ data: { id: params.id } })
    if (!relay) throw notFound()
    return { relay }
  },
  component: RelayDetailRoute,
})

function RelayDetailRoute() {
  const { relay } = Route.useLoaderData()
  return <RelayDetailPage relay={relay} />
}
