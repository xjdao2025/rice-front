import { createFileRoute } from '@tanstack/react-router'

import { BaishitongPage, type BaishitongSearch } from '~/features/baishitong/BaishitongPage'
import { getTips, getToolbox } from '~/features/baishitong/data'

// 乡建百事通首页：q 带问题、cat 分类、tab=tools 工具箱、new 装订后新卡。静态 JSON + 工具箱接口在 loader 里取一次。
export const Route = createFileRoute('/alliance/baishitong/')({
  validateSearch: (search: Record<string, unknown>): BaishitongSearch => ({
    q: typeof search.q === 'string' && search.q.trim() ? search.q.trim() : undefined,
    cat: typeof search.cat === 'string' && search.cat.trim() ? search.cat.trim() : undefined,
    tab: search.tab === 'tools' ? 'tools' : undefined,
    new: typeof search.new === 'string' && search.new.trim() ? search.new.trim() : undefined,
  }),
  loader: async () => ({ tips: await getTips(), toolbox: await getToolbox() }),
  component: BaishitongRoute,
})

function BaishitongRoute() {
  const { tips, toolbox } = Route.useLoaderData()
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  return <BaishitongPage
    tips={tips}
    toolbox={toolbox}
    search={search}
    onSearch={(patch) => void navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true })}
  />
}
