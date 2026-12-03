import { Link } from '@tanstack/react-router'
import { Check, Copy, Mail, RefreshCw } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import nodeNeeds from '~/content/node-needs.json'
import youthFile from '~/content/youth.json'
import { Sheet } from '~/components/Sheet'
import { SampleTag } from '~/components/SampleTag'
import { useToast } from '~/components/Toast'
import { profileById, type NodeNeed } from '~/features/market/profile'

import { LetterCard } from './LetterCard'
import './youth.css'
import { SKILL_GROUPS, groupsOf, inviteText, matchScore, type Youth } from './match'

/** 想来乡村的年轻人：「假设我是」节点条 + 技能胶囊 + 按「对得上」排序的来信列表 + 点卡弹层复制邀请。 */

/** 乡建页入口卡：白卡，标题 + Mail 24 + 副行，整卡点进 /alliance/youth。 */
export function YouthEntry() {
  const people = youthFile.people.length
  const needs = nodeNeeds.needs.length
  return <Link to="/alliance/youth" className="xj-card xj-card--press xj-youth-entry">
    <span className="xj-youth-entry__head">
      <Mail size={24} strokeWidth={1.75} aria-hidden="true" />
      <span className="xj-youth-entry__title">想来乡村的年轻人</span>
    </span>
    <span className="xj-youth-entry__sub">{people} 位想来乡村 · {needs} 个节点在找人</span>
  </Link>
}

export function YouthPage({ people, needs, note, as }: {
  people: Youth[]
  needs: NodeNeed[]
  note: string
  as?: string
}) {
  const [needIndex, setNeedIndex] = useState(() => {
    if (!as) return 0
    const index = needs.findIndex((need) => need.node_id === as)
    return index >= 0 ? index : 0
  })
  const [skill, setSkill] = useState('')
  const [openId, setOpenId] = useState<string | null>(null)
  const [invited, setInvited] = useState<Set<string>>(new Set())

  const currentNeed = needs[needIndex]
  const profile = profileById(currentNeed.node_id)

  const filtered = skill ? people.filter((person) => groupsOf(person).includes(skill)) : people
  const sorted = [...filtered].sort((a, b) =>
    matchScore(b, currentNeed) - matchScore(a, currentNeed) || (a.id < b.id ? -1 : 1))
  const openPerson = openId ? people.find((person) => person.id === openId) ?? null : null

  return <div className="page">
    <header className="xj-youth-head">
      <h1>想来乡村的年轻人</h1>
      <p>他们写下自己的处境，节点可以请 TA 来</p>
    </header>

    <section className="xj-card xj-card--tint xj-need-bar">
      <div className="xj-need-bar__lead">
        <span>假设我是</span>
        <button type="button" className="xj-btn xj-btn--text" onClick={() => setNeedIndex((i) => (i + 1) % needs.length)}>
          换一个<RefreshCw size={18} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>
      <div className="xj-need-bar__who">
        <span className="xj-need-bar__name">{profile?.name ?? ''}</span>
        <SampleTag />
      </div>
      <p className="xj-need-bar__text">{currentNeed.text}</p>
      <div className="xj-need-tags">想找会{currentNeed.tags.map((tag) => <span key={tag} className="xj-badge xj-badge--neutral">{tag}</span>)}</div>
    </section>

    <div className="xj-youth-skills">
      <p className="xj-field-label">会什么</p>
      <div className="xj-chip-row" role="group" aria-label="技能">
        <button type="button" className="xj-chip" aria-pressed={skill === ''} onClick={() => setSkill('')}>
          全部<small>{people.length}</small>
        </button>
        {SKILL_GROUPS.map((group) => {
          const count = people.filter((person) => groupsOf(person).includes(group.key)).length
          return <button key={group.key} type="button" className="xj-chip" aria-pressed={skill === group.key} onClick={() => setSkill(skill === group.key ? '' : group.key)}>
            {group.name}<small>{count}</small>
          </button>
        })}
      </div>
    </div>

    {sorted.length
      ? <div key={`${skill}:${needIndex}`} className="xj-rise-in">
        <p className="xj-youth-count">对得上的排前面 · {sorted.length} 封</p>
        <div className="xj-card-stack">
          {sorted.map((person) => <LetterCard
            key={person.id}
            person={person}
            need={currentNeed}
            invited={invited.has(person.id)}
            onOpen={() => setOpenId(person.id)}
          />)}
        </div>
      </div>
      : <div className="xj-empty">
        <span className="xj-empty__icon"><Mail size={40} strokeWidth={1.75} aria-hidden="true" /></span>
        <p className="xj-empty__title">这一类还没有来信</p>
        <button type="button" className="xj-btn xj-btn--secondary xj-btn--sm" onClick={() => setSkill('')}>看全部</button>
      </div>}

    <p className="xj-youth-foot">{note}</p>

    {openPerson && <YouthSheet
      person={openPerson}
      need={currentNeed}
      onClose={() => setOpenId(null)}
      onInvited={(id) => setInvited((prev) => { const next = new Set(prev); next.add(id); return next })}
    />}
  </div>
}

/** 点来信卡打开的底部弹层：全文 + 会 / 想找 / 能帮你 + 邀请预览 + 「复制邀请，发给 TA」。
 *  用公共 Sheet：Esc / 点遮罩关闭。 */
function YouthSheet({ person, need, onClose, onInvited }: {
  person: Youth
  need: NodeNeed
  onClose: () => void
  onInvited: (id: string) => void
}) {
  const profile = profileById(need.node_id)
  const text = profile ? inviteText(person, need, profile) : ''
  const [copied, setCopied] = useState(false)
  const copyTimer = useRef<number | null>(null)
  const { toast, toastNode } = useToast()
  useEffect(() => () => { if (copyTimer.current) window.clearTimeout(copyTimer.current) }, [])
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      if (copyTimer.current) window.clearTimeout(copyTimer.current)
      copyTimer.current = window.setTimeout(() => setCopied(false), 2000)
      onInvited(person.id)
    } catch {
      setCopied(false)
      toast('没复制成功，长按文字手动复制', 'error')
    }
  }
  return <Sheet title={`${person.alias}的来信`} onClose={onClose}>
    <div className="xj-youth-sheet">
      <div className="xj-youth-sheet-head">
        <div>
          <div className="xj-youth-sheet-title-row"><SampleTag /></div>
          <p className="xj-youth-sheet-meta">{person.age} · {person.from}</p>
        </div>
        <span className="xj-postmark" aria-hidden="true">能待<b>{person.stay}</b></span>
      </div>
      <p className="xj-youth-sheet-story">「{person.story}」</p>
      <div className="xj-youth-sheet-kv">
        <b>会</b><span className="xj-youth-sheet-kv__chips">{person.skills.map((skill) => <span key={skill} className="xj-badge xj-badge--neutral">{skill}</span>)}</span>
        <b>想找</b><span>{person.wants}</span>
        <b>能帮你</b><span>{person.offer}</span>
      </div>
      <p className="xj-field-label">请 TA 来</p>
      <pre className="xj-copy-preview" data-copied={copied || undefined}>{text}</pre>
      <button type="button" className="xj-btn xj-btn--lg xj-btn--primary xj-btn--block xj-copy-btn" data-copied={copied || undefined} onClick={() => void copy()}>
        {copied ? <Check key="ok" className="xj-copy-btn__check" strokeWidth={1.75} aria-hidden="true" /> : <Copy key="copy" strokeWidth={1.75} aria-hidden="true" />}
        {copied ? '已复制，去微信粘贴' : '复制邀请，发给 TA'}
      </button>
      <span className="xj-sr-only" aria-live="polite">{copied ? '已复制' : ''}</span>
      <p className="xj-youth-sheet-note">示例人物不会真的收到邀请和稻米。</p>
      {toastNode}
    </div>
  </Sheet>
}
