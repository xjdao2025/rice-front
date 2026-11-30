import { Download, ImageDown, LoaderCircle, Smartphone } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import QRCode from 'react-qr-code'

import { Sheet } from '~/components/Sheet'
import { useToast } from '~/components/Toast'

import { download } from '../grains/qr-export'
import type { Daily } from './data'
import { shortDate } from './format'
import { isWeChatUA, POSTER_FAIL, posterFileName, posterQrUrl, renderPoster } from './poster'
import './poster.css'

const SAVE_OK = '图片已下载'
const HINT = '长按图片可以保存或直接转发到微信群'
const WECHAT_HINT = '长按图片 → 保存图片 / 发送给朋友'

function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * 日报底部「保存图片」。点一下生成 1080 宽竖版长图：
 * 成功先浮出缩略图（减少动态时跳过），600ms 后打开预览层；失败弹 toast。
 * 二维码渲染在页面里一个不占位的 hidden div 里，生成时把它的 <svg> 交给 poster.ts 合成。
 */
export function PosterButton({ day }: { day: Daily }) {
  const [busy, setBusy] = useState(false)
  const [poster, setPoster] = useState<{ dataUrl: string; blob: Blob } | null>(null)
  const [thumb, setThumb] = useState(false)
  const [preview, setPreview] = useState(false)
  const { toast, toastNode } = useToast()
  const qrRef = useRef<HTMLDivElement>(null)
  const timer = useRef<number | null>(null)
  // 只在预览层挂载后用到，服务端渲染时不会出现微信分支
  const wechat = typeof navigator !== 'undefined' && isWeChatUA(navigator.userAgent)

  useEffect(() => () => { if (timer.current) window.clearTimeout(timer.current) }, [])

  const close = () => {
    if (timer.current) { window.clearTimeout(timer.current); timer.current = null }
    setPreview(false)
    setThumb(false)
    setPoster(null)
  }

  const generate = async () => {
    const svg = qrRef.current?.querySelector('svg')
    if (!svg) { toast(POSTER_FAIL, 'error'); return }
    // 上一次的缩略图计时器还挂着时先收掉，避免连点两次后旧计时器又开一次预览层
    if (timer.current) { window.clearTimeout(timer.current); timer.current = null }
    setThumb(false)
    setBusy(true)
    try {
      const image = await renderPoster(day, svg)
      setPoster(image)
      setBusy(false)
      if (prefersReducedMotion()) { setPreview(true); return }
      setThumb(true)
      timer.current = window.setTimeout(() => { setThumb(false); setPreview(true) }, 600)
    } catch {
      setBusy(false)
      toast(POSTER_FAIL, 'error')
    }
  }

  const save = async () => {
    if (!poster) return
    const fileName = posterFileName(day.date)
    const file = new File([poster.blob], fileName, { type: 'image/png' })
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] })
        return
      } catch (error) {
        // 用户在系统面板里点了取消：静默返回
        if ((error as Error).name === 'AbortError') return
      }
    }
    download(poster.blob, fileName)
    close()
    toast(SAVE_OK)
  }

  return <>
    <button
      type="button"
      className="xj-btn xj-btn--primary xj-btn--lg xj-poster-btn"
      disabled={busy}
      aria-busy={busy ? 'true' : undefined}
      onClick={() => void generate()}
    >
      {thumb && poster ? <img className="xj-poster-thumb" src={poster.dataUrl} alt="" aria-hidden="true" /> : null}
      {busy
        ? <LoaderCircle className="xj-poster-spin" strokeWidth={1.75} aria-hidden="true" />
        : <ImageDown strokeWidth={1.75} aria-hidden="true" />}
      {busy ? '正在生成…' : '保存图片'}
    </button>
    <div className="xj-sr-only" aria-hidden="true" ref={qrRef}>
      <QRCode value={posterQrUrl()} level="M" size={288} fgColor="#173D2F" bgColor="#FFFFFF" />
    </div>
    {preview && poster ? <Sheet title="长图已生成" onClose={close}>
      <div className="xj-poster-frame">
        <img src={poster.dataUrl} alt={`乡建日报 ${shortDate(day.date)} 长图`} />
      </div>
      <p className="xj-poster-hint">
        <Smartphone strokeWidth={1.75} aria-hidden="true" />
        {wechat ? <b>{WECHAT_HINT}</b> : HINT}
      </p>
      {wechat ? null : <button type="button" className="xj-btn xj-btn--primary xj-btn--lg xj-btn--block" onClick={() => void save()}>
        <Download strokeWidth={1.75} aria-hidden="true" />保存到手机
      </button>}
      <button type="button" className="xj-btn xj-btn--text xj-poster-close" onClick={close}>关闭</button>
    </Sheet> : null}
    {toastNode}
  </>
}
