import { Wheat } from 'lucide-react'

// 兑换价格签（12-A §3.10）：只表达「花稻米能换到这个东西」。
// 浅金底，左侧大数字，中间一道虚线，右侧稻穗票根。amount 为 null 时显示「价格面议」。
export function PriceTag({ amount, size = 'md' }: { amount: number | null; size?: 'md' | 'sm' }) {
  if (amount == null) return <span className={`xj-price-tag xj-price-tag--${size} is-plain`}>价格面议</span>
  const text = amount.toLocaleString('en-US')
  return <span className={`xj-price-tag xj-price-tag--${size}`} aria-label={`${text} 稻米`}>
    <b className="xj-price-tag__num" aria-hidden>{text}</b>
    <span className="xj-price-tag__stub" aria-hidden><Wheat size={16} strokeWidth={1.75} />{size === 'md' && '稻米'}</span>
  </span>
}
