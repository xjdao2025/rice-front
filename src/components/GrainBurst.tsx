import { useLayoutEffect, useRef } from 'react'
import { Wheat } from 'lucide-react'

import '~/styles/grain-burst.css'

// GrainBurst 只在送出成功后由客户端挂载（回执是 receipt 状态变化后才渲染的），不参与服务端渲染。
// 所以 useLayoutEffect 在首次绘制前就把数字改成 0、双横线的 scaleX(0) 起始帧也在首帧前生效，没有闪烁问题。
// 减少动态由组件内 matchMedia 判断，命中直接显示终态。

/** 「确认送出」按钮在被点下那一刻的位置（视口坐标）。弹层关掉后仍用这个位置作米粒起点。 */
export type BurstOrigin = { left: number; top: number; width: number; height: number }

type Props = {
  amount: number
  /** 米粒起点；不传则从数额上方落下 */
  origin?: BurstOrigin | null
  /** 只在回执里用 hero；也可在「收到稻米」提示里用 display */
  size?: 'display' | 'hero'
}

const EASE_OUT = 'cubic-bezier(.2, .8, .2, 1)'
const EASE_IN_OUT = 'cubic-bezier(.4, 0, .2, 1)'
const EASE_SPRING = 'cubic-bezier(.34, 1.4, .64, 1)'
export const RICE_PATH = 'M5 .8C7.9 2.6 9.2 6.4 8.6 10.2 8.1 13.4 6.6 15.2 5 15.2S1.9 13.4 1.4 10.2C.8 6.4 2.1 2.6 5 .8Z'
export const GERM_PATH = 'M3.6 12.6c.5.9 1 1.3 1.4 1.3'
const SVG_NS = 'http://www.w3.org/2000/svg'

const format = (n: number) => n.toLocaleString('en-US')
const rand = (min: number, max: number) => min + Math.random() * (max - min)
const grainCount = (amount: number) => (amount < 20 ? 6 : amount < 100 ? 10 : 12)

export function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/** 在按钮的 onClick / clickAction 里调用，记下起点 */
export function originOf(element: Element | null | undefined): BurstOrigin | null {
  if (!element) return null
  const { left, top, width, height } = element.getBoundingClientRect()
  return { left, top, width, height }
}

function makeGrain(layer: HTMLElement, color: string) {
  const el = document.createElement('span')
  el.className = 'xj-burst-grain'
  el.style.color = color
  const svg = document.createElementNS(SVG_NS, 'svg')
  svg.setAttribute('viewBox', '0 0 10 16')
  svg.setAttribute('aria-hidden', 'true')
  const body = document.createElementNS(SVG_NS, 'path')
  body.setAttribute('d', RICE_PATH)
  body.setAttribute('fill', 'currentColor')
  const germ = document.createElementNS(SVG_NS, 'path')
  germ.setAttribute('d', GERM_PATH)
  germ.setAttribute('fill', 'none')
  germ.setAttribute('stroke', '#FFFEFA')
  germ.setAttribute('stroke-opacity', '.55')
  germ.setAttribute('stroke-width', '1')
  germ.setAttribute('stroke-linecap', 'round')
  svg.append(body, germ)
  el.append(svg)
  layer.append(el)
  return el
}

/** 二次贝塞尔采样成关键帧：位置 + 旋转 + 缩放 + 透明度 */
function flightKeyframes(from: { x: number; y: number }, to: { x: number; y: number }, ctrl: { x: number; y: number }): Keyframe[] {
  const steps = 12
  const r0 = rand(-40, 40)
  const spin = rand(140, 260) * (Math.random() < 0.5 ? -1 : 1)
  const peak = rand(0.85, 1.15)
  const frames: Keyframe[] = []
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const u = 1 - t
    const x = u * u * from.x + 2 * u * t * ctrl.x + t * t * to.x
    const y = u * u * from.y + 2 * u * t * ctrl.y + t * t * to.y
    const scale = t < 0.15 ? 0.6 + (peak - 0.6) * (t / 0.15) : t > 0.86 ? peak - (peak - 0.45) * ((t - 0.86) / 0.14) : peak
    const opacity = t < 0.1 ? t / 0.1 : t > 0.86 ? 1 - (t - 0.86) / 0.14 : 1
    frames.push({ offset: t, transform: `translate(${x}px, ${y}px) rotate(${r0 + spin * t}deg) scale(${scale})`, opacity })
  }
  return frames
}

export function GrainBurst({ amount, origin, size = 'hero' }: Props) {
  const amountRef = useRef<HTMLSpanElement>(null)
  const numRef = useRef<HTMLSpanElement>(null)
  const wheatRef = useRef<HTMLSpanElement>(null)
  const lineRef = useRef<HTMLSpanElement>(null)
  const originRef = useRef(origin)
  originRef.current = origin

  useLayoutEffect(() => {
    const amountEl = amountRef.current
    const numEl = numRef.current
    const lineEl = lineRef.current
    if (!amountEl || !numEl || !lineEl) return
    const finalText = format(amount)
    // 改 React 自己的那个文本节点（nodeValue），不用 textContent，免得 React 之后更新到一个已脱离的节点
    const setText = (value: string) => { if (numEl.firstChild) numEl.firstChild.nodeValue = value; else numEl.textContent = value }
    // 减少动态 / 不支持 WAAPI：直接显示终态
    if (prefersReducedMotion() || typeof amountEl.animate !== 'function') { setText(finalText); return }

    const animations: Animation[] = []
    let frame = 0
    let layer: HTMLDivElement | null = null

    // 数额要在视口里，米才有地方落（弹层是 fixed，起点坐标不受滚动影响）
    amountEl.scrollIntoView({ block: 'nearest' })
    setText('0')

    // 1. 数字滚动：160ms 后开始，740ms，二次 ease-out
    const countDelay = 160
    const countDuration = 740
    const start = performance.now() + countDelay
    const tick = (now: number) => {
      const p = Math.min(1, Math.max(0, (now - start) / countDuration))
      const eased = 1 - (1 - p) * (1 - p)
      setText(format(Math.round(amount * eased)))
      if (p < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)

    // 2. 米粒：从按钮扬起，越过数额，落进去
    const target = numEl.getBoundingClientRect()
    const from = originRef.current
    layer = document.createElement('div')
    layer.className = 'xj-burst-layer'
    layer.setAttribute('aria-hidden', 'true')
    document.body.append(layer)
    const count = grainCount(amount)
    for (let i = 0; i < count; i++) {
      const to = { x: target.left + target.width * rand(0.15, 0.85), y: target.top + target.height * rand(0.4, 0.7) }
      const start = from
        ? { x: from.left + from.width * rand(0.25, 0.75), y: from.top + from.height * 0.4 }
        : { x: to.x + rand(-24, 24), y: to.y - rand(72, 104) }
      const ctrl = {
        x: (start.x + to.x) / 2 + rand(-70, 70),
        y: Math.min(start.y, to.y) - rand(60, 110),
      }
      const grain = makeGrain(layer, i % 2 ? 'var(--xj-grain-deep)' : 'var(--xj-grain)')
      animations.push(grain.animate(flightKeyframes(start, to, ctrl), {
        duration: 520,
        delay: 60 + (320 / Math.max(1, count - 1)) * i + rand(-12, 12),
        easing: EASE_IN_OUT,
        fill: 'both',
      }))
    }

    // 3. 落定：数额一顿、稻穗点头、双线画出
    animations.push(amountEl.animate(
      [{ transform: 'scale(1)' }, { transform: 'scale(1.04)', offset: 0.4 }, { transform: 'scale(1)' }],
      { duration: 200, delay: 900, easing: EASE_OUT },
    ))
    if (wheatRef.current) animations.push(wheatRef.current.animate(
      [{ transform: 'rotate(0deg)' }, { transform: 'rotate(-12deg)', offset: 0.45 }, { transform: 'rotate(0deg)' }],
      { duration: 260, delay: 840, easing: EASE_SPRING },
    ))
    animations.push(lineEl.animate(
      [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }],
      { duration: 360, delay: 620, easing: EASE_OUT, fill: 'backwards' },
    ))

    // 米粒都落完后撤掉浮层
    const flights = animations.slice(0, count)
    void Promise.all(flights.map((a) => a.finished)).then(() => { layer?.remove(); layer = null }).catch(() => undefined)

    return () => {
      cancelAnimationFrame(frame)
      for (const a of animations) a.cancel()
      layer?.remove()
      layer = null
      setText(finalText)
    }
  }, [amount])

  const text = format(amount)
  return <span className="xj-burst">
    <span className="xj-sr-only">{text} 稻米</span>
    <span ref={amountRef} className={`xj-grain-amount xj-grain-amount--${size}`} aria-hidden="true">
      <span className="xj-grain-amount__num xj-burst__digits">
        <span className="xj-burst__ghost">{text}</span>
        <span ref={numRef}>{text}</span>
      </span>
      <span ref={wheatRef} className="xj-burst__wheat"><Wheat className="xj-wheat" strokeWidth={1.75} /></span>
    </span>
    <span ref={lineRef} className="xj-ledger-line" aria-hidden="true" />
  </span>
}
