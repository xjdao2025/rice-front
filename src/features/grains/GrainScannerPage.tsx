import { Button } from '@astryxdesign/core/Button'
import { useEffect, useRef, useState } from 'react'
import type QrScanner from 'qr-scanner'

function trustedUrl(value: string, origin: string) {
  const url = new URL(value)
  if (url.username || url.password || ![origin, 'https://xjdao.xyz'].includes(url.origin)) throw new Error('Invalid origin')
  return url
}

export function grainNodeRecipient(value: string, origin: string) {
  const url = trustedUrl(value, origin)
  if (url.search || url.hash) return null
  return url.pathname.match(/^\/nodes\/([a-zA-Z0-9_-]{1,256})\/fund\/?$/)?.[1] ?? null
}

// Match the visible square cropped by object-fit: cover, including its edges.
export function visibleScanRegion({ videoWidth, videoHeight }: Pick<HTMLVideoElement, 'videoWidth' | 'videoHeight'>) {
  const size = Math.min(videoWidth, videoHeight)
  const resolution = Math.min(size, 640)
  return {
    x: Math.round((videoWidth - size) / 2), y: Math.round((videoHeight - size) / 2),
    width: size, height: size, downScaledWidth: resolution, downScaledHeight: resolution,
  }
}

export function grainCodeRecipient(value: string, origin: string) {
  const url = trustedUrl(value, origin)
  const profile = url.pathname.match(/^\/profile\/([^/]+)$/)
  const recipient = profile && url.searchParams.get('send') === '1'
    ? decodeURIComponent(profile[1])
    : url.pathname === '/middle-page' ? new URLSearchParams(url.search.replace(/\+/g, '%2B')).get('receiveUser') : null
  if (!recipient || !/^(?:did:[a-z0-9]+:[a-zA-Z0-9._:%-]+|[a-zA-Z0-9][a-zA-Z0-9._@+-]{0,319})$/.test(recipient)) throw new Error('Invalid recipient')
  return recipient
}

export function GrainScannerPage({ onRead, onNodeRead, parseCode, checkin = false, assetName = '稻米' }: { onRead: (recipient: string) => void; onNodeRead?: (nodeId: string) => void; checkin?: boolean; parseCode?: (value: string, origin: string) => string; assetName?: string }) {
  const video = useRef<HTMLVideoElement>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const active = useRef(true)
  const [cameraError, setCameraError] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const accept = (value: string) => {
    if (!active.current) return
    const origin = window.location.origin
    try {
      const nodeId = !parseCode && grainNodeRecipient(value, origin)
      if (nodeId) {
        if (!onNodeRead) {
          setError('这是节点收稻米码，请从个人钱包扫码向节点转入稻米。')
          return
        }
        active.current = false
        onNodeRead(nodeId)
        return
      }
      const recipient = (parseCode ?? grainCodeRecipient)(value, origin)
      active.current = false
      onRead(recipient)
    } catch {
      setError(checkin ? "请扫描本场活动的签到码。" : `已读到二维码，请使用${onNodeRead ? '个人或节点' : ''}接收${assetName}码。`)
    }
  }
  useEffect(() => {
    active.current = true
    let cancelled = false
    let scanner: QrScanner | undefined
    void import('qr-scanner').then(async ({ default: Scanner }) => {
      if (cancelled || !video.current) return
      scanner = new Scanner(video.current, (result) => { if (!cancelled) accept(result.data) }, { preferredCamera: 'environment', maxScansPerSecond: 5, calculateScanRegion: visibleScanRegion })
      await scanner.start()
    }).catch(() => {
      if (!cancelled) setCameraError('无法使用摄像头，请检查相机权限，或选择二维码图片。')
    })
    return () => { cancelled = true; active.current = false; scanner?.destroy() }
  }, [onRead, onNodeRead, parseCode, assetName])
  const readImage = async (file?: File) => {
    if (!file || busy) return
    setBusy(true); setError('')
    try {
      const { default: Scanner } = await import('qr-scanner')
      const result = await Scanner.scanImage(file, { returnDetailedScanResult: true })
      accept(result.data)
    } catch {
      if (active.current) setError('未读到二维码，请选择完整、清晰、无遮挡的图片。')
    } finally { if (active.current) setBusy(false) }
  }
  return <div className="page business-panel form-stack">
      <p>{checkin ? "对准组织者出示的本场活动签到码。" : <>对准{onNodeRead ? '个人或节点' : ''}接收{assetName}码，请核对收款方。</>}</p>
      <video ref={video} className="grain-scanner-video" muted playsInline aria-label={checkin ? "活动签到扫码画面" : `接收${assetName}码扫描画面`} />
      {cameraError && <p className="muted" role="status">{cameraError}</p>}
      {error && <p className="inline-error" role="alert">{error}</p>}
      <input ref={fileInput} type="file" accept="image/*" hidden aria-label="二维码图片" onChange={(event) => { void readImage(event.target.files?.[0]); event.target.value = '' }} />
      <div className="form-actions"><Button label="选择二维码图片" variant="secondary" isLoading={busy} isDisabled={busy} onClick={() => fileInput.current?.click()} /></div>
    </div>
}
