import { EmptyState } from '@astryxdesign/core/EmptyState'
import { useNavigate } from '@tanstack/react-router'
import { ChevronRight, HandHelping } from 'lucide-react'
import { useState } from 'react'

import { Avatar } from '~/components/Avatar'
import { COPY_FAILED } from '~/components/CopyButton'
import { SampleTag } from '~/components/SampleTag'
import { useToast } from '~/components/Toast'
import type { HelpItem } from './help'
import { relativeTime } from '~/features/thanks/store'
import './help.css'

// 任务页「求助」标签：群里的一句话，三个动作都把人带回微信群或官网上的下一步。
// 数据只来自 help.json（由路由 loader 取一次传进来），页面不写加载骨架和出错态。

export const CAN_HELP_TOAST = '已复制。回到微信群里粘贴，回复 TA'
export const TASK_COPY_TOAST = '已复制任务内容。在表单里逐项粘贴'
export const SAMPLE_TASK_TOAST = '这是示例求助，不去发任务'
/** 「去发任务」：复制后 400ms 再跳，toast 先在原页出现（本页唯一的定时器）。 */
export const COMPOSE_DELAY = 400
/** 原话超过 4 行折叠的近似阈值。 */
const LONG_ASK = 64

/** 原话里的链接只显示域名，不可点：原话是证据，不是入口。 */
export function displayAsk(ask: string) {
  return ask.replace(/https?:\/\/([^\s/]+)\/?/g, '$1')
}

export function canHelpText(item: HelpItem) {
  return `我能帮：${item.draft.title}`
}

/** 「去发任务」复制的内容：官方任务表单没有预填参数，逐项粘贴。 */
export function taskCopyText(item: HelpItem) {
  return `标题：${item.draft.title}\n说明：${item.draft.description}\n要求：${item.draft.requirement}\n每人稻米：${item.draft.rewardAmount}`
}

export function thanksSearch(item: Pick<HelpItem, 'id'>) {
  return { new: item.id }
}

type HelpCardProps = {
  item: HelpItem
  open: boolean
  onToggle: (id: string) => void
  onCanHelp: (item: HelpItem) => void
  onCompose: (item: HelpItem) => void
  onThanks: (item: HelpItem) => void
}

export function HelpCard({ item, open, onToggle, onCanHelp, onCompose, onThanks }: HelpCardProps) {
  const ask = displayAsk(item.ask)
  const long = Array.from(ask).length > LONG_ASK
  return <article id={item.id} className="xj-card xj-help-card">
    <div className="xj-help-top">
      <svg className="xj-help-quote-mark" viewBox="0 0 32 24" aria-hidden="true">
        <path fill="currentColor" d="M0 24V14C0 6.5 4 1.6 12 0l1.2 3.2C8.6 4.6 6.4 7.4 6.2 11H12v13H0Zm18 0V14c0-7.5 4-12.4 12-14l1.2 3.2c-4.6 1.4-6.8 4.2-7 7.8H30v13H18Z" />
      </svg>
      {item.sample ? <SampleTag /> : null}
    </div>
    <p className={`xj-help-ask${open ? ' is-open' : ''}`}>{ask}</p>
    {long && !open ? <button type="button" className="xj-help-more" onClick={() => onToggle(item.id)}>展开</button> : null}
    <div className="xj-help-by">
      <Avatar name={item.speaker} />
      <div>
        <b>{item.speaker}</b>
        <span>{item.group} · {relativeTime(item.at)}</span>
      </div>
    </div>
    <div className="xj-help-actions">
      <button type="button" className="xj-btn xj-btn--primary" onClick={() => onCanHelp(item)}>
        <HandHelping strokeWidth={1.75} aria-hidden="true" />我能帮
      </button>
      <div className="xj-help-links">
        <button type="button" className="xj-btn xj-btn--text" onClick={() => onCompose(item)}>
          去发任务<ChevronRight strokeWidth={1.75} aria-hidden="true" />
        </button>
        <button type="button" className="xj-btn xj-btn--text" onClick={() => onThanks(item)}>
          帮完了，写谢谢卡<ChevronRight strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>
    </div>
  </article>
}

export function HelpList({ items, onSeeTasks }: { items: HelpItem[]; onSeeTasks: () => void }) {
  const navigate = useNavigate()
  const { toast, toastNode } = useToast()
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set())

  const copy = async (text: string, done: string) => {
    try {
      await navigator.clipboard.writeText(text)
      toast(done)
      return true
    } catch {
      toast(COPY_FAILED, 'error')
      return false
    }
  }

  const toggle = (id: string) => setOpen((previous) => {
    const next = new Set(previous)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    return next
  })
  const canHelp = (item: HelpItem) => copy(canHelpText(item), CAN_HELP_TOAST)
  const compose = async (item: HelpItem) => {
    if (item.sample) { toast(SAMPLE_TASK_TOAST); return }
    if (!await copy(taskCopyText(item), TASK_COPY_TOAST)) return
    window.setTimeout(() => { void navigate({ to: '/compose', search: { kind: 'task' } }) }, COMPOSE_DELAY)
  }
  // 离开求助页直接路由跳转，谢谢卡页由 ?new= 打开「我要谢谢某人」并预填。
  const writeThanks = (item: HelpItem) => { void navigate({ to: '/thanks', search: thanksSearch(item) }) }

  if (!items.length) {
    return <EmptyState
      className="xj-empty xj-help-empty"
      icon={<span className="xj-empty__icon"><HandHelping strokeWidth={1.75} aria-hidden="true" /></span>}
      title="这几天群里没有求助。"
      actions={<button type="button" className="xj-btn xj-btn--secondary" onClick={onSeeTasks}>去看任务</button>}
    />
  }

  return <>
    <section className="xj-help-list xj-rise-in" aria-label="群里的求助">
      {items.map((item) => <HelpCard key={item.id} item={item} open={open.has(item.id)} onToggle={toggle}
        onCanHelp={canHelp} onCompose={compose} onThanks={writeThanks} />)}
    </section>
    <p className="xj-help-foot">求助是从群聊里挑出来的，<br />先在群里核对原话。</p>
    {toastNode}
  </>
}
