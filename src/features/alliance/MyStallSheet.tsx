import { Store } from 'lucide-react'
import { useState } from 'react'

import { Sheet } from '~/components/Sheet'
import { isStallDraftValid, type MyStallDraft } from './my-stalls'

// 「布置我的摊位」弹层：表单是空白的，不预置示例内容，不做分类与联系方式输入。
// 用公共 Sheet 与 xj-input / xj-chip / xj-field 样式。
// 校验只有两条：我能提供什么、摊位名去空格后非空；稻米是 1–99999 的整数或选了面议。不满足时按钮灰，不弹红字。
export function MyStallSheet({ onSubmit, onClose }: { onSubmit: (draft: MyStallDraft) => boolean; onClose: () => void }) {
  const [title, setTitle] = useState('')
  const [intro, setIntro] = useState('')
  const [price, setPrice] = useState('')
  const [negotiable, setNegotiable] = useState(false)
  const [stall, setStall] = useState('')

  const valid = isStallDraftValid({ stall, title, price: negotiable ? null : price === '' ? 0 : Number(price) })
  const submit = () => {
    if (!valid) return
    onSubmit({
      stall: stall.trim(),
      title: title.trim(),
      intro: intro.trim(),
      price: negotiable ? null : Number(price),
      category: 'other',
      contact: '',
    })
  }

  return <Sheet title="布置我的摊位" onClose={onClose}>
    <div className="xj-stall-form">
      <div>
        <p className="xj-field-label">我能提供什么</p>
        <input className="xj-input" maxLength={20} placeholder="比如：教你用 AI 写文案" value={title}
          onChange={(event) => setTitle(event.target.value)} />
      </div>
      <div>
        <p className="xj-field-label">一句话介绍</p>
        <textarea className="xj-input" maxLength={40} placeholder="怎么换、多久、在哪儿" value={intro}
          onChange={(event) => setIntro(event.target.value)} />
      </div>
      <div>
        <p className="xj-field-label">换多少稻米</p>
        <div className="xj-stall-price">
          <span className="xj-stall-price__wrap">
            <input className="xj-input" inputMode="numeric" maxLength={5} disabled={negotiable}
              value={negotiable ? '' : price}
              onChange={(event) => setPrice(event.target.value.replace(/\D/g, ''))} />
            <span className="xj-stall-price__unit" aria-hidden="true">稻米</span>
          </span>
          <button type="button" className="xj-chip" aria-pressed={negotiable}
            onClick={() => { setNegotiable(!negotiable); setPrice('') }}>面议</button>
        </div>
      </div>
      <div>
        <p className="xj-field-label">摊位名</p>
        <input className="xj-input" maxLength={16} placeholder="比如：小禾的手作摊" value={stall}
          onChange={(event) => setStall(event.target.value)} />
      </div>
      <div className="xj-stall-submit">
        <p className="xj-field-note">先存在这台手机上，换台手机看不到。</p>
        <button type="button" className="xj-btn xj-btn--primary xj-btn--lg xj-btn--block" disabled={!valid} onClick={submit}>
          <Store size={20} strokeWidth={1.75} aria-hidden="true" />摆上摊位
        </button>
      </div>
    </div>
  </Sheet>
}
