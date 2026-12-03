import { Fragment, type CSSProperties } from 'react'
import { Wheat } from 'lucide-react'

import type { Relay, RelayStep } from './relay'

/** 米粒轮廓与胚芽线（viewBox 0 0 10 16）。 */
const RICE_PATH = 'M5 .8C7.9 2.6 9.2 6.4 8.6 10.2 8.1 13.4 6.6 15.2 5 15.2S1.9 13.4 1.4 10.2C.8 6.4 2.1 2.6 5 .8Z'
const GERM_PATH = 'M3.6 12.6c.5.9 1 1.3 1.4 1.3'

/** 竖/横向稻穗共用的米粒：实心填 currentColor（深浅由调用方给），空心用 xj-relay-grain--hollow。 */
function RelayGrain({ hollow, deep, down = false }: { hollow: boolean; deep: boolean; down?: boolean }) {
  return <svg
    className={`xj-relay-grain${hollow ? ' xj-relay-grain--hollow' : ''}${down ? ' is-down' : ''}`}
    viewBox="0 0 10 16" aria-hidden="true"
    style={{ color: deep ? 'var(--xj-grain-deep)' : 'var(--xj-grain)' }}
  >
    <path d={RICE_PATH} fill="currentColor" />
    <path d={GERM_PATH} stroke="#FFFEFA" strokeOpacity=".55" strokeWidth="1" fill="none" strokeLinecap="round" />
  </svg>
}

function monthDay(iso: string): string {
  const [, m, d] = iso.split('-')
  return `${Number(m)}月${Number(d)}日`
}

function GrainAmountInline({ amount }: { amount: number }) {
  return <span className="xj-grain-amount" aria-label={`${amount} 稻米`}>
    <span className="xj-grain-amount__num">{amount}</span>
    <Wheat className="xj-wheat" strokeWidth={1.75} aria-hidden="true" />
  </span>
}

/** 详情页竖向稻穗：穗轴 + 每棒一行 + 跨节点穗节 + 末端提示。 */
export function RelaySpike({ relay }: { relay: Relay }) {
  return <div className="xj-relay-spike">
    <span className="xj-relay-axis" aria-hidden="true" />
    {relay.steps.map((step, index) => (
      <Fragment key={index}>
        <div className="xj-relay-row" style={{ '--i': index, '--tilt': index % 2 ? '28deg' : '-28deg' } as CSSProperties}>
          <RelayGrain hollow={step.amount == null} deep={index % 2 === 1} />
          <div className="xj-relay-row__body">
            <div className="xj-relay-row__head">
              <span>第 {index + 1} 棒 · {monthDay(step.at)}</span>
              {step.source === 'thanks' && <span className="xj-badge xj-badge--neutral">来自谢谢卡</span>}
              {step.amount != null && <GrainAmountInline amount={step.amount} />}
            </div>
            <p className="xj-relay-row__who">{step.from.name}<i>→</i>{step.to.name}</p>
            <p className="xj-relay-row__what">{step.what}</p>
          </div>
        </div>
        {step.to.node !== step.from.node && (
          <div className="xj-relay-knot" style={{ '--i': index + 1 } as CSSProperties}>
            <span className="xj-relay-knot__word">到了</span>
            <span className="xj-badge xj-badge--tint">{step.to.node}</span>
          </div>
        )}
      </Fragment>
    ))}
    <p className="xj-relay-tip">传到这里了。</p>
  </div>
}

const STRIP_MAX = 8

/** 横向小穗：列表卡、乡建页细行。最多 8 粒，超过时第 8 位写「+N」。 */
export function RelayStrip({ steps, mini = false }: { steps: RelayStep[]; mini?: boolean }) {
  const overflow = steps.length > STRIP_MAX
  const shown = overflow ? steps.slice(0, STRIP_MAX - 1) : steps
  const more = steps.length - shown.length
  return <span className={`xj-relay-strip${mini ? ' xj-relay-strip--mini' : ''}`} aria-hidden="true">
    {shown.map((step, index) => <RelayGrain key={index} hollow={step.amount == null} deep={index % 2 === 1} down={index % 2 === 1} />)}
    {more > 0 && <span className="xj-relay-more">+{more}</span>}
  </span>
}
