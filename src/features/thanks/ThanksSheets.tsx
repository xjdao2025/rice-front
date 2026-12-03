import { Check, Copy, Search, UserRound } from 'lucide-react'
import { useEffect, useId, useState } from 'react'
import { Link } from '@tanstack/react-router'

import { Avatar } from '~/components/Avatar'
import { Sheet } from '~/components/Sheet'
import { COPY_FAILED } from '~/components/CopyButton'
import { useToast } from '~/components/Toast'
import type { RicePublicUser } from '~/lib/models'

import { findTransferRecipients } from '../grains/api'
import { useStoredSession } from '../session/session'
import { ACTION_MAX, thanksStore, type ThanksView } from './store'

/** 搜索官网用户（复用送稻米页的 findTransferRecipients），输入停 300ms 再搜。 */
function useUserSearch(enabled: boolean, initial = '') {
  const { session } = useStoredSession()
  const [query, setQuery] = useState(initial)
  const [results, setResults] = useState<RicePublicUser[]>([])
  const [error, setError] = useState('')
  const [looking, setLooking] = useState(false)
  const token = session?.token
  useEffect(() => {
    if (!enabled || !token) return
    const text = query.trim().replace(/^@/, '')
    if (!text) { setResults([]); setError(''); setLooking(false); return }
    let active = true
    setLooking(true)
    const timer = window.setTimeout(() => {
      findTransferRecipients({ data: { token, identifier: text } })
        .then((found) => { if (!active) return; setResults(found.users); setError('') })
        .catch(() => { if (active) setError('搜不了，检查网络后再试') })
        .finally(() => { if (active) setLooking(false) })
    }, 300)
    return () => { active = false; window.clearTimeout(timer) }
  }, [enabled, query, token])
  return { session, query, setQuery, results, setResults, error, looking }
}

const currentPath = () => (typeof window === 'undefined' ? '/thanks' : window.location.pathname)

export type NewThanksPrefill = { helpId: string; speaker: string; title: string; sample: boolean }

/** 从求助带过来的事由：draft.title 超过 30 字截断。 */
export function prefillAction(title: string) {
  const chars = Array.from(title.trim())
  return chars.length > ACTION_MAX ? `${chars.slice(0, ACTION_MAX).join('')}…` : chars.join('')
}

/** 新建必填校验：按钮不禁用，点了在空的那一项下面写红字并聚焦。 */
export function validateNewThanks(input: { from: string; action: string }) {
  return { from: input.from.trim() ? '' : '这一项要填', action: input.action.trim() ? '' : '这一项要填' }
}

export function NewThanksSheet({ prefill, onClose, onSaved }: { prefill?: NewThanksPrefill | null; onClose: () => void; onSaved: () => void }) {
  const [handle, setHandle] = useState<string | null>(null)
  const [action, setAction] = useState(prefill ? prefillAction(prefill.title) : '')
  const [impact, setImpact] = useState('')
  const [errors, setErrors] = useState<{ from?: string; action?: string }>({})
  const search = useUserSearch(!handle)
  const from = search.query
  const fromId = useId()
  const actionId = useId()
  const to = prefill?.speaker ?? '我'

  const pick = (user: RicePublicUser) => { search.setQuery(user.nickname || user.handle); setHandle(user.handle); search.setResults([]) }

  const save = () => {
    const next = validateNewThanks({ from, action })
    setErrors(next)
    if (next.from) { document.getElementById(fromId)?.focus(); return }
    if (next.action) { document.getElementById(actionId)?.focus(); return }
    thanksStore.add({ from: from.trim(), to, action: action.trim(), impact: impact.trim() || null, sample: prefill?.sample ?? false, fromHelp: prefill?.helpId ?? null, handle })
    onSaved()
  }

  return <Sheet title="我要谢谢某人" onClose={onClose}>
    {prefill ? <div className="xj-prefill-source">
      <span className="xj-prefill-mark" aria-hidden="true">❝</span>
      <div><b>来自 {prefill.speaker} 的求助</b><p>{prefill.title}</p></div>
    </div> : null}
    <div className="xj-send-field">
      <label className="xj-field-label" htmlFor={fromId}>谁帮了你</label>
      <div className="xj-thanks-pick">
        {handle ? <Avatar name={from} /> : <UserRound strokeWidth={1.75} aria-hidden="true" />}
        <input id={fromId} className="xj-thanks-input" value={from} placeholder={prefill ? `帮了 ${prefill.speaker} 的人` : '群昵称或官网用户名'}
          autoComplete="off" onChange={(event) => { search.setQuery(event.target.value); setHandle(null); if (errors.from) setErrors((e) => ({ ...e, from: '' })) }} />
      </div>
      {!handle && search.results.length ? <div className="xj-who-list" role="listbox" aria-label="官网用户">
        {search.results.map((user) => <button type="button" key={user.id} className="xj-who-row" role="option" aria-selected={false} onClick={() => pick(user)}>
          <Avatar name={user.nickname || user.handle} src={user.avatar?.url} /><span className="xj-who-body"><b>{user.nickname || user.handle}</b><span>{user.handle}</span></span>
        </button>)}
      </div> : null}
      {errors.from ? <p className="inline-error" role="alert">{errors.from}</p> : null}
    </div>
    <div className="xj-send-field">
      <label className="xj-field-label" htmlFor={actionId}>帮了什么</label>
      {prefill ? <p className="xj-prefill-note">从求助带过来的，可以改</p> : null}
      <textarea id={actionId} className="xj-thanks-input xj-thanks-textarea" rows={2} value={action} maxLength={ACTION_MAX + 10} placeholder="一句话，比如：借我调音台用了两天"
        onChange={(event) => { setAction(event.target.value); if (errors.action) setErrors((e) => ({ ...e, action: '' })) }} />
      <div className="xj-thanks-count-row"><span className={Array.from(action).length > ACTION_MAX ? 'xj-thanks-count is-over' : 'xj-thanks-count'}>{Array.from(action).length} / {ACTION_MAX}</span></div>
      {errors.action ? <p className="inline-error" role="alert">{errors.action}</p> : null}
    </div>
    <div className="xj-send-field">
      <label className="xj-field-label" htmlFor={`${actionId}-impact`}>有什么影响（可不填）</label>
      <textarea id={`${actionId}-impact`} className="xj-thanks-input xj-thanks-textarea" rows={2} value={impact} maxLength={120} onChange={(event) => setImpact(event.target.value)} />
    </div>
    <button type="button" className="xj-btn xj-btn--primary xj-btn--block xj-sheet-save" onClick={save}>记下来</button>
  </Sheet>
}

/** 「这是谁？」：按群昵称搜官网用户，选中后同一昵称的卡都认上这个人。 */
export function WhoSheet({ card, onClose }: { card: ThanksView; onClose: () => void }) {
  const search = useUserSearch(true, card.from)  // 预填昵称
  const [selected, setSelected] = useState<RicePublicUser | null>(null)
  const { toast, toastNode } = useToast()
  const token = search.session?.token
  useEffect(() => {
    // 精确命中只有一个人：直接选中
    if (!selected && search.results.length === 1 && (search.results[0].nickname === card.from || search.results[0].handle === card.from)) setSelected(search.results[0])
  }, [search.results])

  const save = () => {
    if (!selected) return
    thanksStore.resolveHandle(card.from, selected.handle)
    onClose()
  }
  const copyInvite = async () => {
    try { await navigator.clipboard.writeText(window.location.origin); toast('已复制，去发给 TA') }
    catch { toast(COPY_FAILED, 'error') }
  }

  return <Sheet title="这是谁？" onClose={onClose}>
    <p className="xj-who-nick">群里的昵称：{card.from}</p>
    {!token ? <p className="xj-who-hint">登录后才能搜官网用户。<Link to="/login" search={{ returnTo: currentPath() }} className="xj-link">去登录</Link></p> : <>
      <div className="xj-thanks-pick">
        <Search strokeWidth={1.75} aria-hidden="true" />
        <input className="xj-thanks-input" value={search.query} autoComplete="off" aria-label="搜索官网用户" onChange={(event) => { search.setQuery(event.target.value); setSelected(null) }} />
      </div>
      {search.error ? <p className="inline-error" role="alert">{search.error}</p> : null}
      <div className="xj-who-list" role="listbox" aria-label="搜索结果">
        {search.results.map((user) => {
          const on = selected?.id === user.id
          return <button type="button" key={user.id} className={`xj-who-row${on ? ' is-on' : ''}`} role="option" aria-selected={on} onClick={() => setSelected(user)}>
            <Avatar name={user.nickname || user.handle} src={user.avatar?.url} />
            <span className="xj-who-body"><b>{user.nickname || user.handle}</b><span>{user.handle}</span></span>
            {on ? <Check strokeWidth={1.75} aria-hidden="true" /> : null}
          </button>
        })}
      </div>
      {!search.looking && search.query.trim() && !search.results.length && !search.error ? <div className="xj-who-none">
        <p>没找到。可能 TA 还没注册官网</p>
        <button type="button" className="xj-btn xj-btn--text" onClick={() => void copyInvite()}><Copy strokeWidth={1.75} aria-hidden="true" />复制邀请</button>
      </div> : null}
    </>}
    <button type="button" className="xj-btn xj-btn--primary xj-btn--block xj-sheet-save" disabled={!selected} onClick={save}>就是 TA</button>
    <button type="button" className="xj-btn xj-btn--text xj-btn--block" onClick={onClose}>还没注册，先不认</button>
    {toastNode}
  </Sheet>
}
