import { Link } from '@tanstack/react-router'
import { ChevronDown, Stamp, Trash2, UserRound, Wheat } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'

import { Avatar } from '~/components/Avatar'
import { SampleTag } from '~/components/SampleTag'
import { useToast } from '~/components/Toast'
import { COPY_FAILED } from '~/components/CopyButton'

import { ACTION_MAX, cardDate, relativeTime, splitEvidence, thanksStore, thanksText, type ThanksView } from './store'

export const SAMPLE_SEND_TOAST = '这是示例，不会真的转出'
const SAY_TOAST = '已复制，去群里发'

export type ThanksTab = 'pending' | 'confirmed' | 'all'

/** 「去送稻米」的地址：带上收件人，送稻米页预填。 */
export function sendSearch(card: Pick<ThanksView, 'helper_handle'>) {
  return { to: card.helper_handle ?? undefined }
}

/** 卡片当前该有的动作区：pending / confirmed（有账号）/ who（没对上账号）/ sent。 */
export function cardMode(card: ThanksView): 'pending' | 'confirmed' | 'who' | 'sent' {
  if (card.state === 'pending') return 'pending'
  if (card.sent) return 'sent'
  return card.helper_handle ? 'confirmed' : 'who'
}

export function ThanksCard({ card, justConfirmed = false, arrived = false, onConfirm, onRemove, onWho }: {
  card: ThanksView
  justConfirmed?: boolean
  arrived?: boolean
  onConfirm: (id: string) => void
  onRemove: (id: string) => void
  onWho: (card: ThanksView) => void
}) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(card.action)
  const [draftError, setDraftError] = useState('')
  const actions = useRef<HTMLDivElement>(null)
  const { toast, toastNode } = useToast()
  const mode = cardMode(card)
  const confirmed = mode !== 'pending'

  // 确认后把焦点移到新出现的主按钮，键盘用户不丢位置
  useEffect(() => {
    if (!justConfirmed) return
    actions.current?.querySelector<HTMLElement>('a, button')?.focus({ preventScroll: true })
  }, [justConfirmed])

  const sayThanks = async () => {
    try { await navigator.clipboard.writeText(thanksText(card)); toast(SAY_TOAST) }
    catch { toast(COPY_FAILED, 'error') }
  }

  const save = () => {
    const text = draft.trim()
    if (!text) { setDraftError('写一句帮了什么'); return }
    thanksStore.edit(card.id, text)
    setEditing(false)
    setDraftError('')
  }

  const openEdit = () => { setDraft(card.action); setDraftError(''); setEditing(true) }

  let primary: ReactNode
  if (mode === 'pending') {
    primary = <button type="button" className="xj-btn xj-btn--primary" onClick={() => onConfirm(card.id)}>
      <Stamp strokeWidth={1.75} aria-hidden="true" />确认，记下来
    </button>
  } else if (mode === 'sent') {
    primary = <span className="xj-badge xj-badge--grain"><Wheat strokeWidth={1.75} aria-hidden="true" />已送稻米</span>
  } else if (mode === 'who') {
    primary = <button type="button" className="xj-btn xj-btn--secondary" onClick={() => onWho(card)}>
      <UserRound strokeWidth={1.75} aria-hidden="true" />这是谁？
    </button>
  } else {
    primary = <Link
      className="xj-btn xj-btn--grain"
      to="/me/grains/send"
      search={sendSearch(card)}
      onClick={(event) => { if (card.sample) { event.preventDefault(); toast(SAMPLE_SEND_TOAST) } }}
    >
      <Wheat strokeWidth={1.75} aria-hidden="true" />去送稻米
    </Link>
  }

  return <article
    id={card.id}
    className={`xj-card xj-thanks-card${arrived ? ' xj-arrive' : ''}`}
    data-state={mode === 'pending' ? 'pending' : mode === 'sent' ? 'sent' : 'confirmed'}
    data-just-confirmed={justConfirmed || undefined}
  >
    <span className="xj-thanks-bar" aria-hidden="true" />
    <div className="xj-thanks-head">
      <Avatar name={card.from} />
      <div className="xj-thanks-who">
        <b>{card.from}</b> <span className="is-soft">帮了</span> {card.to}
        {card.sample ? <SampleTag /> : null}
        {card.fromHelp ? <span className="xj-badge xj-badge--tint">来自求助</span> : null}
      </div>
      <div className="xj-thanks-head-right">
        {confirmed ? <span className="xj-seal" aria-label="已记">已记</span> : null}
        <button type="button" className="xj-thanks-del" aria-label="删除这张谢谢卡" onClick={() => onRemove(card.id)}>
          <Trash2 strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>
    </div>

    {editing ? (
      <div className="xj-thanks-edit">
        <textarea
          className="xj-thanks-editor"
          value={draft}
          maxLength={ACTION_MAX + 10}
          rows={2}
          autoFocus
          aria-label="帮了什么"
          onChange={(event) => { setDraft(event.target.value); if (draftError) setDraftError('') }}
        />
        <div className="xj-thanks-edit-foot">
          <span className={Array.from(draft).length > ACTION_MAX ? 'xj-thanks-count is-over' : 'xj-thanks-count'}>{Array.from(draft).length} / {ACTION_MAX}</span>
        </div>
        {draftError ? <p className="xj-thanks-error" role="alert">{draftError}</p> : null}
        <div className="xj-thanks-edit-actions">
          <button type="button" className="xj-btn xj-btn--primary" onClick={save}>保存</button>
          <button type="button" className="xj-btn xj-btn--text" onClick={() => setEditing(false)}>取消</button>
        </div>
      </div>
    ) : (
      <p className="xj-thanks-action">{card.action}</p>
    )}
    {card.impact ? <p className="xj-thanks-impact">影响：{card.impact}</p> : null}

    <details className="xj-thanks-quotebox">
      <summary>
        {card.evidence.length ? <span className="xj-thanks-toggle"><span>原话 {card.evidence.length} 句</span><ChevronDown strokeWidth={1.75} aria-hidden="true" /></span> : null}
        <span className="xj-thanks-src">{card.group ? <><span className="xj-thanks-grp">{card.group}</span> · </> : null}{relativeTime(card.at)}</span>
      </summary>
      <div className="xj-thanks-quote">
        {card.evidence.map((line, index) => {
          const { who, text } = splitEvidence(line)
          return <p key={index}><span className={`who${who === card.from ? ' is-helper' : ''}`}>{who}</span>{text}</p>
        })}
        {card.group ? <footer>{card.group} · {cardDate(card.at)}</footer> : null}
        {confirmed ? <footer>{cardDate(card.at)}确认</footer> : null}
      </div>
    </details>

    <div className="xj-thanks-actions" ref={actions}>
      {primary}
      {mode === 'pending' ? <button type="button" className="xj-btn xj-btn--text" onClick={openEdit}>改一句</button> : null}
      {mode === 'sent' ? <Link className="xj-btn xj-btn--text" to="/me/grains/send" search={sendSearch(card)}
        onClick={(event) => { if (card.sample) { event.preventDefault(); toast(SAMPLE_SEND_TOAST) } }}>再送一些</Link> : null}
      {mode === 'who' ? <p className="xj-thanks-hint">对上官网账号后才能送稻米</p> : null}
      {mode !== 'pending' ? <button type="button" className="xj-btn xj-btn--text" onClick={() => void sayThanks()}>只说谢谢</button> : null}
    </div>
    {toastNode}
  </article>
}
