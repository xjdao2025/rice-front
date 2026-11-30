import { HeartHandshake, Plus, Stamp } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'

import { useToast } from '~/components/Toast'
import { COPY_FAILED } from '~/components/CopyButton'

import { ExclusiveBadge } from '../badges/ExclusiveBadge'
import { ExclusiveBadgeSheet } from '../badges/ExclusiveBadgeSheet'
import { loadHelp } from '../tasks/help'
import type { ThanksCard as ThanksCardData } from './data'
import { buildSummary, groupThanks, thanksStore, useThanksStore, type ThanksView } from './store'
import { ThanksCard, type ThanksTab } from './ThanksCard'
import { NewThanksSheet, WhoSheet, type NewThanksPrefill } from './ThanksSheets'
import '~/styles/seg.css'
import './thanks.css'

export const DELETED_TOAST = '删掉了，可以撤销'
const SUMMARY_TOAST = '已复制，去群里粘贴'
export type ThanksSearch = { tab?: ThanksTab; new?: string; sent?: string }
type Sheet = { type: 'new'; prefill: NewThanksPrefill | null } | { type: 'who'; card: ThanksView } | null

/** `?new=<求助 id>` 的预填：从求助数据取 speaker / draft.title；找不到就不预填。 */
export function prefillFromHelp(helpId: string | null | undefined, items = loadHelp()): NewThanksPrefill | null {
  if (!helpId) return null
  const item = items.find((help) => help.id === helpId)
  return item ? { helpId: item.id, speaker: item.speaker, title: item.draft.title, sample: item.sample } : null
}

/** 当前分段要不要显示这张卡；`?sent=` / `#id` 指向的卡不在分段里时改看「全部」。 */
export function inTab(tab: ThanksTab, card: ThanksView) {
  return tab === 'all' || card.state === tab
}

export function ThanksPage({ cards: initialCards, tab = 'pending', newHelp, sent }: { cards?: ThanksCardData[]; tab?: ThanksTab; newHelp?: string; sent?: string }) {
  const navigate = useNavigate()
  const { cards, ordered, storageOk } = useThanksStore(initialCards)
  const [justConfirmed, setJustConfirmed] = useState<ReadonlySet<string>>(() => new Set())
  const [stay, setStay] = useState<ReadonlySet<string>>(() => new Set())
  const [arrived, setArrived] = useState<string | null>(null)
  // ?new= 进来时弹层随页面一起打开，找不到对应求助也照常打开空白弹层
  const [sheet, setSheet] = useState<Sheet>(() => (newHelp ? { type: 'new', prefill: prefillFromHelp(newHelp) } : null))
  const { toast, toastNode } = useToast()
  const [live, setLive] = useState('')
  const [badgesOpen, setBadgesOpen] = useState(false)

  const counts = useMemo(() => ({
    pending: cards.filter((card) => card.state === 'pending').length,
    confirmed: cards.filter((card) => card.state === 'confirmed').length,
    all: cards.length,
  }), [cards])

  // 到达处理：?sent= 标已送并切到已确认；#id 定位。做完把 sent 从地址栏去掉（replace），刷新不重复。
  useEffect(() => {
    const hash = typeof window === 'undefined' ? '' : window.location.hash.slice(1)
    const target = sent || hash || null
    if (sent) thanksStore.markSent(sent)
    const shown = target ? ordered.find((card) => card.id === target && !card.deleted) : undefined
    if (shown) {
      setArrived(shown.id)
      // 已送稻米的卡一定在「已确认」分段；#id 指向的卡不在当前分段时改看「全部」
      if (sent) void navigate({ to: '/thanks', search: tab === 'all' ? { tab: 'all' } : { tab: 'confirmed' }, replace: true })
      else if (!inTab(tab, shown)) void navigate({ to: '/thanks', search: { tab: 'all' }, replace: true })
      const frame = requestAnimationFrame(() => document.getElementById(shown.id)?.scrollIntoView({ block: 'center' }))
      return () => cancelAnimationFrame(frame)
    }
    if (sent) void navigate({ to: '/thanks', search: tab === 'pending' ? {} : { tab }, replace: true })
  }, [])

  const changeTab = (next: ThanksTab) => {
    setJustConfirmed(new Set())
    setStay(new Set())
    void navigate({ to: '/thanks', search: next === 'pending' ? {} : { tab: next }, replace: true })
  }
  const confirm = (id: string) => {
    thanksStore.confirm(id)
    setJustConfirmed((previous) => new Set(previous).add(id))
    setLive('已确认，记下来了。')
  }
  const remove = (id: string) => {
    thanksStore.remove(id)
    setStay((previous) => new Set(previous).add(id))
    toast(DELETED_TOAST)
  }
  const restore = (id: string) => {
    thanksStore.restore(id)
    setStay((previous) => { const next = new Set(previous); next.delete(id); return next })
  }
  const closeSheet = () => {
    setSheet(null)
    // 关弹层不保存，也去掉 ?new=
    if (newHelp) void navigate({ to: '/thanks', search: tab === 'pending' ? {} : { tab }, replace: true })
  }
  const saveNew = () => {
    setSheet(null)
    if (newHelp) void navigate({ to: '/thanks', search: tab === 'pending' ? {} : { tab }, replace: true })
  }

  // 刚确认的卡留在当前分段原位，切换分段后才按新状态归类；刚删的卡换成细条留在原位
  const visible = useMemo(() => ordered.filter((card) => (!card.deleted || stay.has(card.id)) && (inTab(tab, card) || justConfirmed.has(card.id))), [ordered, stay, tab, justConfirmed])
  const groups = groupThanks(visible)
  const summaryText = buildSummary(cards)

  const copySummary = async () => {
    try { await navigator.clipboard.writeText(summaryText); toast(SUMMARY_TOAST) }
    catch { toast(COPY_FAILED, 'error') }
  }

  const openNew = () => setSheet({ type: 'new', prefill: prefillFromHelp(newHelp) })

  const empty = !visible.length
  return <div className="page xj-thanks-page">
    <header className="xj-thanks-header">
      <div className="xj-thanks-title">
        <h1>谢谢</h1>
        <button type="button" className="xj-btn xj-btn--primary xj-thanks-new-desk" onClick={openNew}><Plus strokeWidth={1.75} aria-hidden="true" />我要谢谢某人</button>
      </div>
      <p className="xj-thanks-lead">群里的每一次帮忙，都值得被记下来。</p>
      <div className="xj-seg" role="tablist" aria-label="谢谢卡分段">
        {([['pending', '待确认'], ['confirmed', '已确认'], ['all', '全部']] as const).map(([value, label]) => (
          <button type="button" key={value} role="tab" aria-selected={tab === value} className="xj-seg__item" onClick={() => changeTab(value)}>
            {label} <span className="xj-seg__num">{counts[value]}</span>
          </button>
        ))}
      </div>
    </header>

    <div className="xj-thanks-badges">
      <ExclusiveBadge size={40} />
      <button type="button" className="xj-btn xj-btn--text" onClick={() => setBadgesOpen(true)}>看看我的徽章 ›</button>
    </div>

    {empty ? (tab === 'pending' && counts.all ? (
      <div className="xj-empty xj-rise-in" role="status">
        <span className="xj-empty__icon"><Stamp strokeWidth={1.75} aria-hidden="true" /></span>
        <h2 className="xj-empty__title">都确认过了。</h2>
        <p className="xj-empty__desc">群里新的谢谢会在第二天出现在这里。</p>
        <button type="button" className="xj-btn xj-btn--secondary" onClick={() => changeTab('confirmed')}>看已确认的</button>
      </div>
    ) : !counts.all ? (
      <div className="xj-empty xj-rise-in" role="status" data-testid="thanks-empty">
        <span className="xj-empty__icon"><HeartHandshake strokeWidth={1.75} aria-hidden="true" /></span>
        <h2 className="xj-empty__title">还没有谢谢卡。</h2>
        <p className="xj-empty__desc">有人帮了你，可以先记一笔。</p>
        <button type="button" className="xj-btn xj-btn--primary" onClick={openNew}>我要谢谢某人</button>
      </div>
    ) : (
      <div className="xj-empty xj-rise-in" role="status">
        <span className="xj-empty__icon"><Stamp strokeWidth={1.75} aria-hidden="true" /></span>
        <h2 className="xj-empty__title">还没有确认的谢谢卡。</h2>
        <p className="xj-empty__desc">在「待确认」里看一眼，对的就点确认。</p>
        <button type="button" className="xj-btn xj-btn--secondary" onClick={() => changeTab('pending')}>去待确认</button>
      </div>
    )) : null}

    <section key={tab} className="xj-thanks-list xj-rise-in" aria-live="off">
      {groups.map((group) => <div className="xj-thanks-group" key={group.key}>
        <div className="xj-ledger-date"><span>{group.label} · {group.group}</span></div>
        {group.cards.map((card) => card.deleted ? (
          <div className="xj-thanks-deleted xj-rise-in" key={card.id}>
            <span>已删除 · {card.from} 帮了 {card.to}</span>
            <button type="button" className="xj-btn xj-btn--text" onClick={() => restore(card.id)}>撤销</button>
          </div>
        ) : (
          <ThanksCard key={card.id} card={card} justConfirmed={justConfirmed.has(card.id)} arrived={arrived === card.id}
            onConfirm={confirm} onRemove={remove} onWho={(who: ThanksView) => setSheet({ type: 'who', card: who })} />
        ))}
      </div>)}
      {tab === 'confirmed' && summaryText ? (
        <div className="xj-thanks-summary xj-card xj-card--tint">
          <p>把这周确认的 {counts.confirmed} 张写成一段话，发回群里</p>
          <button type="button" className="xj-btn xj-btn--secondary" onClick={() => void copySummary()}>复制到群里</button>
        </div>
      ) : null}
    </section>

    <p className="xj-thanks-foot">{storageOk ? <>确认记录只在这台设备上。<br />送出的稻米记在官网账上。</> : '这个浏览器不能保存确认记录，刷新后会还原。'}</p>
    <button type="button" className="xj-btn xj-btn--primary xj-fab" onClick={openNew}><Plus strokeWidth={1.75} aria-hidden="true" />我要谢谢某人</button>
    <span className="xj-sr-only" aria-live="polite">{live}</span>
    {toastNode}
    {sheet?.type === 'new' ? <NewThanksSheet prefill={sheet.prefill} onClose={closeSheet} onSaved={saveNew} /> : null}
    {sheet?.type === 'who' ? <WhoSheet card={sheet.card} onClose={() => setSheet(null)} /> : null}
    {badgesOpen ? <ExclusiveBadgeSheet onClose={() => setBadgesOpen(false)} /> : null}
  </div>
}
