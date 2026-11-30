import { createFileRoute, Link, notFound } from '@tanstack/react-router'

import { TipDetail } from '~/features/baishitong/TipDetail'
import { useLocalTips } from '~/features/baishitong/local'
import { getTip } from '~/features/baishitong/data'

// 经验卡详情：local- 开头的卡服务端取不到，挂载后从内存数组找。
export const Route = createFileRoute('/alliance/baishitong/$id')({
  loader: async ({ params }) => {
    const tip = await getTip({ data: { id: params.id } })
    if (!tip && !params.id.startsWith('local-')) throw notFound()
    return { tip }
  },
  component: TipRoute,
})

function TipRoute() {
  const { id } = Route.useParams()
  const { tip } = Route.useLoaderData()
  const localTips = useLocalTips()
  const resolved = tip ?? localTips.find((local) => local.id === id) ?? null
  if (!resolved) {
    return <div className="page xj-empty">
      <span className="xj-empty__icon" aria-hidden="true">?</span>
      <p className="xj-empty__title">这条经验不在了。</p>
      <Link className="xj-btn xj-btn--secondary" to="/alliance/baishitong">回百事通</Link>
    </div>
  }
  return <TipDetail tip={resolved} />
}
