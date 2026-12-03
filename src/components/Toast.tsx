import { Check, CircleAlert } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'

type ToastItem = { id: number; body: string; type: 'success' | 'error' }

/** 12-A §3.8 toast：一次一条，新的替换旧的，2400ms 后消失。
 *  样式 .xj-toast 是 fixed 定位（底栏上方居中），所以调用方直接把 toastNode 渲染在自己的树里即可，不需要全局挂载点。 */
export function useToast() {
  const [item, setItem] = useState<ToastItem | null>(null)
  const timer = useRef<number | null>(null)
  useEffect(() => () => { if (timer.current) window.clearTimeout(timer.current) }, [])
  const toast = useCallback((body: string, type: ToastItem['type'] = 'success') => {
    setItem({ id: Date.now(), body, type })
    if (timer.current) window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setItem(null), 2400)
  }, [])
  const toastNode = item ? <div key={item.id} className={`xj-toast${item.type === 'error' ? ' xj-toast--error' : ''}`} role={item.type === 'error' ? 'alert' : 'status'}>
    {item.type === 'error' ? <CircleAlert strokeWidth={1.75} aria-hidden="true" /> : <Check strokeWidth={1.75} aria-hidden="true" />}
    {item.body}
  </div> : null
  return { toast, toastNode }
}
