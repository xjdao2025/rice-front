import { createFileRoute } from '@tanstack/react-router'

import { getHelp, loadHelp, type HelpItem } from '~/features/tasks/help'
import { TasksPage, type TasksSearch } from '~/features/tasks/TasksPage'
import { getTaskPage, type TaskPage } from '~/features/tasks/api'
import { keepPreviousOnError, type RefreshedPage } from './-loaders'

type TaskRouteData = RefreshedPage<TaskPage> & { help: HelpItem[] }

export const Route = createFileRoute('/tasks/')({
  staleTime: 30_000,
  preloadStaleTime: 30_000,
  // tab：不带参数默认「任务」；只有 tab=help 显示求助。
  validateSearch: (search: Record<string, unknown>): TasksSearch => ({
    tab: search.tab === 'help' ? 'help' : undefined,
  }),
  beforeLoad: ({ matches }): { previousData: TaskRouteData | undefined } => ({
    previousData: matches.find((match) => match.routeId === '/tasks/')?.loaderData as TaskRouteData | undefined,
  }),
  // 求助 JSON 打包在服务端产物里，loader 里取一次给页面做底（照 routes/thanks.tsx 的写法）；任务列表刷新失败时保留上次内容。
  // getHelp 取不到时直接用同一份 JSON：求助是静态内容，不该因为它让整个任务页报错。
  loader: { staleReloadMode: 'background', handler: async ({ context }): Promise<TaskRouteData> => {
    const [page, help] = await Promise.all([
      keepPreviousOnError(context.previousData, () => getTaskPage({ data: { limit: 12, sort: 'published' } })),
      getHelp().catch(() => loadHelp()),
    ])
    return { ...page, help }
  } },
  component: TasksRoute,
})

function TasksRoute() {
  const { page, refreshError, help } = Route.useLoaderData()
  const { tab } = Route.useSearch()
  return <TasksPage initialPage={page} refreshError={refreshError} help={help} tab={tab} />
}
