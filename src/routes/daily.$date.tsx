import { createFileRoute, useRouter } from '@tanstack/react-router'
import { Skeleton } from '@astryxdesign/core/Skeleton'

import { loadDaily, loadDailyDates } from '~/features/daily/data'
import { DailyPage } from '~/features/daily/DailyPage'
import { latestDailyDate, neighborDates } from '~/features/daily/format'

type DailyRouteData = { date: string; day: ReturnType<typeof loadDaily>; prev: string | null; next: string | null; latest: string | null }

export const Route = createFileRoute('/daily/$date')({
  // 日报是打包进来的 JSON，loader 里同步读；没有这一天时 day 为 null，页面显示「这一天没有日报」。
  loader: ({ params }): DailyRouteData => {
    const dates = loadDailyDates()
    const { prev, next } = neighborDates(dates, params.date)
    const days = dates.flatMap((date) => { const day = loadDaily(date); return day ? [day] : [] })
    return { date: params.date, day: loadDaily(params.date), prev, next, latest: latestDailyDate(days) }
  },
  pendingComponent: DailySkeleton,
  errorComponent: DailyError,
  component: DailyRoute,
})

function DailyRoute() {
  return <DailyPage {...Route.useLoaderData()} />
}

function DailySkeleton() {
  return <div className="page xj-daily-page" aria-busy="true" aria-label="正在加载日报">
    <Skeleton height={56} radius={4} />
    <Skeleton height={20} width="60%" radius={4} style={{ marginTop: 16 }} />
    <Skeleton height={160} radius={4} style={{ marginTop: 24 }} />
    <Skeleton height={220} radius={4} style={{ marginTop: 12 }} />
  </div>
}

function DailyError() {
  const router = useRouter()
  return <div className="page xj-daily-page">
    <div className="inline-error" role="alert">
      <span>日报暂时无法加载</span>
      <button type="button" className="xj-btn xj-btn--text" onClick={() => void router.invalidate()}>重试</button>
    </div>
  </div>
}
