import { Download, ImageDown, LoaderCircle, Smartphone } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import QRCode from 'react-qr-code'

import { Sheet } from '~/components/Sheet'
import { useToast } from '~/components/Toast'

import { isWeChatUA } from '../daily/poster'
import { download } from './qr-export'
import {
  RECEIPT_POSTER_FAIL,
  receiptPosterFileName,
  receiptPosterUrl,
  renderReceiptPoster,
  type ReceiptPosterData,
} from './receipt-poster'
import './receipt-poster.css'

const SAVE_OK = '图片已下载'
const HINT = '长按图片可以保存或直接转发到微信'
const WECHAT_HINT = '长按图片 → 保存图片 / 发送给朋友'

function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * 回执里「复制给 TA」旁边的「保存图片」。交互照搬日报 PosterButton：
 * 隐藏的 <QRCode> 取 svg → canvas 合成 1080×1440 → 缩略图浮出 → 底部预览层；
 * 微信里只提示长按保存，其他浏览器 navigator.share(files) 或下载。
 */
export function ReceiptPosterButton({ data }: { data: ReceiptPosterData }) {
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
    if (!svg) { toast(RECEIPT_POSTER_FAIL, 'error'); return }
    if (timer.current) { window.clearTimeout(timer.current); timer.current = null }
    setThumb(false)
    setBusy(true)
    try {
      const image = await renderReceiptPoster(data, svg)
      setPoster(image)
      setBusy(false)
      if (prefersReducedMotion()) { setPreview(true); return }
      setThumb(true)
      timer.current = window.setTimeout(() => { setThumb(false); setPreview(true) }, 600)
    } catch {
      setBusy(false)
      toast(RECEIPT_POSTER_FAIL, 'error')
    }
  }

  const save = async () => {
    if (!poster) return
    const fileName = receiptPosterFileName(data.recipientName)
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
      className="xj-btn xj-btn--secondary xj-btn--lg xj-receipt-poster"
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
      <QRCode
        value={receiptPosterUrl(data.recipientHandle, data.recipientDid)}
        level="M"
        size={288}
        fgColor="#173D2F"
        bgColor="#FFFFFF"
      />
    </div>
    {preview && poster ? <Sheet title="记录图已生成" onClose={close}>
      <div className="xj-poster-frame">
        <img src={poster.dataUrl} alt={`${data.senderName} 送给 ${data.recipientName} 的送稻米记录`} />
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
