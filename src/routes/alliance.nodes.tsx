import { createFileRoute } from '@tanstack/react-router'
import { getDirectory } from '~/features/nodes/api'
import { NodesPanel } from '~/features/nodes/NodesPanel'

export const Route = createFileRoute('/alliance/nodes')({
  loader: () => getDirectory().catch(() => null),
  staleTime: 15_000,
  component: () => <NodesPanel initial={Route.useLoaderData()} />,
})
