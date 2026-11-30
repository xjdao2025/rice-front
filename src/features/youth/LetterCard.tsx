import { Check, ChevronRight } from 'lucide-react'

import { SampleTag } from '~/components/SampleTag'
import type { NodeNeed } from '~/features/market/profile'

import { matchWords, type Youth } from './match'

/** 来信卡：右上虚线邮戳、左上「对得上」徽章（分数≥1）、引号自述 3 行截断、
 *  「会」技能徽章、「想找」一行、右对齐署名、底部「示例」+「读全文 ›」。整卡可点开弹层。 */
export function LetterCard({ person, need, invited, onOpen }: {
  person: Youth
  need: NodeNeed
  invited: boolean
  onOpen: () => void
}) {
  const words = matchWords(person, need).slice(0, 2)
  return <button type="button" className="xj-card xj-card--press xj-letter" onClick={onOpen}>
    <span className="xj-postmark" aria-hidden="true">能待<b>{person.stay}</b></span>
    <div className="xj-letter__top">
      {words.length >= 1 ? <span className="xj-badge xj-badge--tint">对得上：{words.join(' ')}</span> : null}
      {invited ? <span className="xj-badge xj-badge--tint xj-rise-in"><Check size={16} strokeWidth={1.75} aria-hidden="true" />已邀请</span> : null}
    </div>
    <p className="xj-letter__story">「{person.story}」</p>
    <div className="xj-letter__row"><b>会</b><span className="xj-letter__chips">{person.skills.map((skill) => <span key={skill} className="xj-badge xj-badge--neutral">{skill}</span>)}</span></div>
    <div className="xj-letter__row"><b>想找</b><span>{person.wants}</span></div>
    <p className="xj-letter__sign">—— {person.alias}，{person.age}，{person.from}</p>
    <div className="xj-letter__foot">
      <SampleTag />
      <span className="xj-link">读全文<ChevronRight size={18} strokeWidth={1.75} aria-hidden="true" /></span>
    </div>
  </button>
}
