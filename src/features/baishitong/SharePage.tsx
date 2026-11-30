import { Link } from '@tanstack/react-router'
import { useState } from 'react'

import nodesProfile from '~/content/nodes-profile.json'

import type { Tip } from './data'
import { baishitongStore } from './local'
import { draftFromArticle, type TipDraft } from './match'
import { TipCard } from './TipCard'
import './baishitong.css'

const NO_NODE = '个人分享'
const NODE_OPTIONS = [...(nodesProfile as { nodes: { name: string }[] }).nodes.map((node) => node.name), NO_NODE]

/** 分享经验：把公众号文章或长消息贴进来，按规则拆成一张经验卡草稿，改一改再收进百事通（先存在当前页面）。 */
export function SharePage() {
  const [draft, setDraft] = useState<TipDraft | null>(null)
  const [bound, setBound] = useState(false)
  const [binding, setBinding] = useState(false)
  const [editing, setEditing] = useState(false)
  const [newId, setNewId] = useState<string | null>(null)

  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [link, setLink] = useState('')
  const [nodeName, setNodeName] = useState(NO_NODE)

  const digest = () => {
    setDraft(draftFromArticle({ title, body, link: link || undefined, node: nodeName === NO_NODE ? undefined : nodeName }))
    setBound(false); setBinding(false); setEditing(false); setNewId(null)
  }
  const bind = () => {
    if (!draft || bound) return
    const id = `local-${Date.now()}`
    baishitongStore.addTip({ ...draft, id })
    setNewId(id); setBound(true); setBinding(true); setEditing(false)
  }

  return <div className="page">
    <h2 className="xj-share-head">把你们的办法贴进来，整理成一张经验卡</h2>
    <div className="xj-card xj-card--tint xj-share-tips">
      <p>可以这样写：</p>
      <p>· 遇到了什么难处</p>
      <p>· 你们是怎么做的，一步一步写</p>
      <p>· 什么情况下管用，什么情况不管用</p>
    </div>
    <div className="xj-form-row"><p className="xj-field-label">标题</p><input className="xj-input" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="例如：我们怎么把研学课程卖给学校" /></div>
    <div className="xj-form-row"><p className="xj-field-label">正文</p><textarea className="xj-input" rows={8} value={body} onChange={(event) => setBody(event.target.value)} placeholder="把公众号文章、群里的长消息贴进来就行" /></div>
    <div className="xj-form-row"><p className="xj-field-label">原文链接（可不填）</p><input className="xj-input" type="url" value={link} onChange={(event) => setLink(event.target.value)} placeholder="https://" /></div>
    <div className="xj-form-row"><p className="xj-field-label">属于哪个节点</p><select className="xj-input" value={nodeName} onChange={(event) => setNodeName(event.target.value)}>{NODE_OPTIONS.map((name) => <option key={name}>{name}</option>)}</select></div>
    <button type="button" className="xj-btn xj-btn--primary xj-btn--lg xj-btn--block xj-share-submit" disabled={!title.trim() || !body.trim()} onClick={digest}>整理成经验卡</button>
    {(!title.trim() || !body.trim()) && <p className="xj-field-note xj-center">标题和正文都要填</p>}
    {draft && <div className="xj-rise-in">
      <div className="xj-section-title xj-share-draft-title"><h2>整理好了，看看对不对</h2></div>
      <DraftSection draft={draft} bound={bound} binding={binding} editing={editing} newId={newId} onEdit={() => setEditing((value) => !value)} onBind={bind} onUpdate={setDraft} />
    </div>}
  </div>
}

function DraftSection({ draft, bound, binding, editing, newId, onEdit, onBind, onUpdate }: {
  draft: TipDraft
  bound: boolean
  binding: boolean
  editing: boolean
  newId: string | null
  onEdit: () => void
  onBind: () => void
  onUpdate: (draft: TipDraft) => void
}) {
  const tip: Tip = { ...draft, id: '' }
  return <>
    <TipCard tip={tip} variant="draft" bound={bound} binding={binding} />
    {bound
      ? <div className="xj-rise-in xj-share-bound">
        <p className="xj-bound-note">已收进百事通。先存在这个页面里，刷新后会消失；正式发布要等后端接口。</p>
        <div className="xj-btn-stack"><Link className="xj-btn xj-btn--primary xj-btn--block" to="/alliance/baishitong" search={{ new: newId ?? undefined }}>回百事通看看</Link></div>
      </div>
      : <>
        {editing && <div className="xj-edit-form xj-rise-in">
          <p className="xj-field-label">问题</p>
          <input className="xj-input" value={draft.question} onChange={(event) => onUpdate({ ...draft, question: event.target.value })} />
          <p className="xj-field-label xj-edit-form__gap">做法（一行一步）</p>
          <textarea className="xj-input" rows={5} value={draft.steps.join('\n')} onChange={(event) => onUpdate({ ...draft, steps: event.target.value.split('\n').filter((line) => line.trim()) })} />
          <p className="xj-field-label xj-edit-form__gap">适用条件</p>
          <input className="xj-input" value={draft.fit} onChange={(event) => onUpdate({ ...draft, fit: event.target.value })} />
          <p className="xj-field-label xj-edit-form__gap">所属节点</p>
          <select className="xj-input" value={draft.node.name} onChange={(event) => onUpdate({ ...draft, node: { id: null, name: event.target.value } })}>{NODE_OPTIONS.map((name) => <option key={name}>{name}</option>)}</select>
          <p className="xj-field-label xj-edit-form__gap">标签（空格分开）</p>
          <input className="xj-input" value={draft.tags.join(' ')} onChange={(event) => onUpdate({ ...draft, tags: event.target.value.split(/\s+/).filter(Boolean) })} />
          <p className="xj-field-label xj-edit-form__gap">分享人</p>
          <input className="xj-input" value={draft.author.name} onChange={(event) => onUpdate({ ...draft, author: { ...draft.author, name: event.target.value } })} />
        </div>}
        <div className="xj-two-btn xj-share-actions">
          <button type="button" className="xj-btn xj-btn--secondary" onClick={onEdit}>{editing ? '改好了' : '改一改'}</button>
          <button type="button" className="xj-btn xj-btn--primary" onClick={onBind}>收进百事通</button>
        </div>
      </>}
  </>
}
