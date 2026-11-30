import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

/** 底部弹层：米纸上的白卡，拖动条 + 标题；Esc / 点遮罩关闭，打开时聚焦第一个输入框或按钮，关闭后焦点回到原处。
 *  挂到 document.body，避免被页面里的层叠上下文和底栏（z 30）盖住。桌面宽度下浮起成圆角卡。 */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const panel = useRef<HTMLDivElement>(null)
  const close = useRef(onClose)
  close.current = onClose
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    panel.current?.querySelector<HTMLElement>('input, textarea, button')?.focus({ preventScroll: true })
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') close.current() }
    window.addEventListener('keydown', onKey)
    return () => { window.removeEventListener('keydown', onKey); previous?.focus?.({ preventScroll: true }) }
  }, [])
  if (typeof document === 'undefined') return null
  return createPortal(<div className="xj-sheet-layer">
    <div className="xj-sheet-scrim" onClick={() => close.current()} />
    <div className="xj-sheet xj-rise-in" role="dialog" aria-modal="true" aria-label={title} ref={panel}>
      <span className="xj-sheet-grip" aria-hidden="true" />
      <h2 className="xj-sheet-title">{title}</h2>
      {children}
    </div>
  </div>, document.body)
}
