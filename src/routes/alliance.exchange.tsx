import { createFileRoute, useRouter } from '@tanstack/react-router'

import { EXCHANGE_TAB_ORDER, ExchangePage, ExchangeSkeleton, getExchangeData, type ExchangeTab } from '~/features/alliance/ExchangePage'

// 乡建市集：活动 / 商品 / 任务取线上真实数据，摊位读 vendors.json，在 loader 里一次取齐；
// 「节点」栏是静态 JSON，不在 loader 里。
// tab：地址参数记住当前栏，取值 nodes / events / goods / tasks / stalls；不带参数默认「节点」（节点栏 29 个，不会空）。
// region：地址参数记住地区（只作用于节点栏），省名或 'multi'；空串 / undefined 当没有。
export const Route = createFileRoute('/alliance/exchange')({
  validateSearch: (search: Record<string, unknown>): { tab?: ExchangeTab; region?: string } => ({
    tab: typeof search.tab === 'string' && (EXCHANGE_TAB_ORDER as readonly string[]).includes(search.tab)
      ? search.tab as ExchangeTab
      : undefined,
    region: typeof search.region === 'string' && search.region.trim() ? search.region.trim() : undefined,
  }),
  loader: () => getExchangeData(),
  // 默认 defaultPendingMs 是 Infinity（router.tsx），会把旧页面留到数据回来；这里立即画骨架。
  pendingMs: 0,
  pendingComponent: ExchangeSkeleton,
  component: ExchangeRoute,
})

function ExchangeRoute() {
  const data = Route.useLoaderData()
  const { tab, region } = Route.useSearch()
  const navigate = Route.useNavigate()
  const router = useRouter()
  return <ExchangePage
    data={data}
    tab={tab ?? 'nodes'}
    region={region ?? ''}
    onTabChange={(next) => void navigate({ search: (prev) => ({ ...prev, tab: next }), replace: true })}
    onRegionChange={(next) => void navigate({ search: (prev) => {
      const { region: _region, ...rest } = prev
      return next ? { ...rest, region: next } : rest
    }, replace: true })}
    onRetry={() => void router.invalidate()}
  />
}
