import { EmptyState } from '@astryxdesign/core/EmptyState'
import { Link, useNavigate } from '@tanstack/react-router'
import { useCallback } from 'react'
import { AutoLoadMore } from '~/components/AutoLoadMore'
import { LoadingState } from '~/components/LoadingState'
import { usePagedBusinessList } from '~/components/usePagedBusinessList'
import type { HelpItem } from './help'
import '~/styles/seg.css'
import { useStoredSession } from '../session/session'
import { getTaskPage, type TaskPage } from './api'
import { HelpList } from './HelpList'
import { TaskCard } from './TaskCard'
import type { RiceTask } from './types'

/** `/tasks?tab=help` 的分段参数；不带参数默认「任务」。 */
export type TasksSearch = { tab?: 'help' }

type TasksPageProps = { nodeId?: string; initialPage?: TaskPage; refreshError?: string; help?: HelpItem[]; tab?: TasksSearch['tab'] }
export function TasksPage(props: TasksPageProps) {
  const { session } = useStoredSession()
  return <TasksPageView key={`${props.nodeId ?? 'all'}:${session?.token ?? 'guest'}`} {...props} />
}

function TasksPageView({ nodeId, initialPage, refreshError = '', help = [], tab }: TasksPageProps) {
  const { session } = useStoredSession()
  const navigate = useNavigate()
  // 节点任务页不加求助标签：求助来自群聊，不属于某个节点。
  const withTabs = !nodeId
  const goTab = (next: TasksSearch['tab']) => {
    void navigate({ to: '/tasks', search: next === 'help' ? { tab: 'help' } : {}, replace: true })
  }
  return <div className="page task-page">
    <div className="business-heading"><h1>{nodeId ? '节点任务' : '全部任务'}</h1>{session && !nodeId && <Link to="/me/tasks">我的任务</Link>}</div>
    {withTabs ? <div className="xj-seg xj-tasks-seg" role="tablist" aria-label="任务与求助">
      <button type="button" role="tab" aria-selected={tab !== 'help'} className="xj-seg__item" onClick={() => goTab(undefined)}>任务</button>
      <button type="button" role="tab" aria-selected={tab === 'help'} className="xj-seg__item" onClick={() => goTab('help')}>
        求助 <span className="xj-seg__num">{help.length}</span>
      </button>
    </div> : null}
    {withTabs && tab === 'help'
      ? <HelpList items={help} onSeeTasks={() => goTab(undefined)} />
      : <TaskList nodeId={nodeId} initialPage={initialPage} refreshError={refreshError} />}
  </div>
}

function TaskList({ nodeId, initialPage, refreshError = '' }: TasksPageProps) {
  const { session, isReady } = useStoredSession()
  const usesRoutePage = Boolean(initialPage && !nodeId)
  const loadPage = useCallback((before?: string) => getTaskPage({ data: {
    token: session?.token,
    nodeId, sort: 'published', limit: 12, before,
  } }), [session?.token, nodeId])
  const { rows: tasks, cursor: nextCursor, loading, error, visibleError, more } = usePagedBusinessList<RiceTask>({
    initialPage, useRoutePage: usesRoutePage, isReady,
    disabled: false,
    refreshError, loadPage,
  })
  return <>
    {visibleError && <p className="inline-error" role="alert">{visibleError}</p>}{loading && (tasks.length ? <p className="refresh-status" role="status">正在加载任务…</p> : <LoadingState label="正在加载任务…" />)}<section className="task-list" aria-busy={loading}>{tasks.map((task) => <TaskCard task={task} key={task.id} />)}</section>
    {!loading && !visibleError && !tasks.length && <EmptyState isCompact title="暂时没有任务。" />}{nextCursor && <AutoLoadMore key={`${nodeId}:${session?.user.id}`} cursor={nextCursor} loading={loading || !isReady} failed={!!error} onLoadMore={more} />}
  </>
}
