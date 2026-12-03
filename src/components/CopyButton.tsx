import { Check } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useToast } from './Toast'

export const COPY_FAILED = '没复制成功，长按文字手动复制'

/** 文字按钮「复制」（12-A §6）：成功后原地换成「✓ 已复制」2000ms，颜色不变；失败弹错误 toast，按钮不变。 */
export function CopyButton({ text, label = '复制', className = '' }: { text: string; label?: string; className?: string }) {
  const [copied, setCopied] = useState(false)
  const timer = useRef<number | null>(null)
  const { toast, toastNode } = useToast()
  useEffect(() => () => { if (timer.current) window.clearTimeout(timer.current) }, [])
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      if (timer.current) window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => setCopied(false), 2000)
    } catch { setCopied(false); toast(COPY_FAILED, 'error') }
  }
  return <>
    <button type="button" className={`xj-btn xj-btn--text xj-copy-text${className ? ` ${className}` : ''}`} data-copied={copied || undefined} onClick={() => void copy()}>
      {copied ? <Check key="ok" className="xj-copy-btn__check" strokeWidth={1.75} aria-hidden="true" /> : null}
      {copied ? '已复制' : label}
    </button>
    <span className="xj-sr-only" aria-live="polite">{copied ? '已复制' : ''}</span>
    {toastNode}
  </>
}
