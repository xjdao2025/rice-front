import { createFileRoute } from '@tanstack/react-router'

import nodeNeeds from '~/content/node-needs.json'
import youthFile from '~/content/youth.json'
import type { NodeNeed } from '~/features/market/profile'
import { YouthPage } from '~/features/youth/YouthPage'
import type { Youth, YouthFile } from '~/features/youth/match'

// 想来乡村的年轻人：静态 JSON 在 loader 里取一次；技能筛选和弹层用组件 state，地址参数只留 as（假设我是哪个节点）。
export const Route = createFileRoute('/alliance/youth')({
  validateSearch: (search: Record<string, unknown>): { as?: string } => ({
    as: typeof search.as === 'string' && search.as.trim() ? search.as.trim() : undefined,
  }),
  loader: () => {
    const file = youthFile as unknown as YouthFile
    const needs = (nodeNeeds as { needs: NodeNeed[] }).needs
    return { people: file.people as Youth[], needs, note: file.note }
  },
  component: YouthRoute,
})

function YouthRoute() {
  const { people, needs, note } = Route.useLoaderData()
  const { as } = Route.useSearch()
  return <YouthPage people={people} needs={needs} note={note} as={as} />
}
