/**
 * 收款码：把 react-qr-code 的 <svg> 合成为白底 PNG（原生 canvas，不加依赖）。
 * 纯函数（文件名、头像 URL）给单测用；导出图片的函数在浏览器里跑。画布 / 下载的底层函数也导出给日报长图复用。
 */

/** 收款页和主页收款码卡共用的保存失败文案。 */
export const QR_SAVE_FAILED = '没能生成图片。长按二维码也可以保存。'

export type QrExportOptions = { handle: string; nickname: string; avatarUrl?: string | null }

export function qrFileName(handle: string) {
  const safe = handle.trim().replace(/[\\/:*?"<>|]/g, '-')
  return `稻米收款码-${safe || 'me'}.png`
}

const CARD_WIDTH = 720
const CARD_HEIGHT = 1080
const WHITE = '#FFFFFF'
const TEXT = '#173D2F'
const MUTED = '#63776B'
const FALLBACK_BG = '#DBE9CC'
const FONT = '-apple-system, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", "Source Han Sans SC", system-ui, sans-serif'

export function svgDataUrl(svg: Element) {
  let markup = new XMLSerializer().serializeToString(svg)
  if (!/^<svg[^>]*xmlns=/.test(markup)) markup = markup.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"')
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`
}

// 头像 URL 加查询参数，绕开页面里普通 <img> 留下的非跨域缓存，否则 canvas 会被污染。
// 相对路径按当前域名补全；blob/data 不动。
export function corsImageUrl(url: string, origin = typeof window === 'undefined' ? '' : window.location.origin) {
  if (/^(blob:|data:)/.test(url)) return url
  const absolute = /^https?:\/\//.test(url) ? url : `${origin}${url.startsWith('/') ? '' : '/'}${url}`
  return `${absolute}${absolute.includes('?') ? '&' : '?'}cors=1`
}

export function loadImage(src: string, crossOrigin: boolean, timeoutMs = 3000): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    let settled = false
    const finish = (action: () => void) => {
      if (settled) return
      settled = true
      window.clearTimeout(timer)
      action()
    }
    const timer = window.setTimeout(() => finish(() => reject(new Error('图片加载超时'))), timeoutMs)
    if (crossOrigin) image.crossOrigin = 'anonymous'
    image.onload = () => finish(() => resolve(image))
    image.onerror = () => finish(() => reject(new Error('图片加载失败')))
    image.src = src
  })
}

// 头像加载失败或超时都直接返回 null，由调用方降级画昵称首字，不向上报错。
export async function loadAvatar(url: string) {
  try { return await loadImage(corsImageUrl(url), true) } catch { return null }
}

function paintCard(qr: HTMLImageElement, opts: QrExportOptions, avatar: HTMLImageElement | null) {
  const canvas = document.createElement('canvas')
  canvas.width = CARD_WIDTH
  canvas.height = CARD_HEIGHT
  const context = canvas.getContext('2d')
  if (!context) throw new Error('浏览器不支持画布')
  const centerX = CARD_WIDTH / 2

  context.fillStyle = WHITE
  context.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT)

  // 二维码：480px，上面留 96px 白边
  context.drawImage(qr, centerX - 240, 96, 480, 480)

  // 头像：144px 正圆，画不进去就画浅绿圆底 + 首字
  const radius = 72
  const avatarY = 720
  context.save()
  context.beginPath()
  context.arc(centerX, avatarY, radius, 0, Math.PI * 2)
  context.closePath()
  if (avatar && avatar.width > 0 && avatar.height > 0) {
    context.clip()
    const scale = Math.max((radius * 2) / avatar.width, (radius * 2) / avatar.height)
    const width = avatar.width * scale
    const height = avatar.height * scale
    context.drawImage(avatar, centerX - width / 2, avatarY - height / 2, width, height)
  } else {
    context.fillStyle = FALLBACK_BG
    context.fill()
    context.fillStyle = TEXT
    context.font = `720 64px ${FONT}`
    context.textAlign = 'center'
    context.textBaseline = 'middle'
    context.fillText(Array.from(opts.nickname.trim())[0]?.toUpperCase() || '?', centerX, avatarY + 2)
  }
  context.restore()

  context.textAlign = 'center'
  context.textBaseline = 'alphabetic'
  context.fillStyle = TEXT
  let nameSize = 40
  context.font = `720 ${nameSize}px ${FONT}`
  while (context.measureText(opts.nickname).width > CARD_WIDTH - 96 && nameSize > 24) {
    nameSize -= 2
    context.font = `720 ${nameSize}px ${FONT}`
  }
  context.fillText(opts.nickname, centerX, avatarY + 160)

  context.fillStyle = MUTED
  context.font = `400 34px ${FONT}`
  context.fillText(`@${opts.handle}`, centerX, avatarY + 210)

  return canvas
}

export function canvasToBlob(canvas: HTMLCanvasElement) {
  return new Promise<Blob>((resolve, reject) => {
    try {
      canvas.toBlob((blob) => { if (blob) resolve(blob); else reject(new Error('图片生成失败')) }, 'image/png')
    } catch (error) { reject(error) }
  })
}

export function download(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = fileName
  anchor.rel = 'noopener'
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/**
 * 把二维码 <svg> 导出成 720×1080 的白底 PNG 并触发下载。
 * 带头像失败两次才 reject：第一次失败自动去掉头像重画一次。
 */
export async function exportQrPng(svg: Element, opts: QrExportOptions): Promise<void> {
  const qr = await loadImage(svgDataUrl(svg), false)
  const avatar = opts.avatarUrl ? await loadAvatar(opts.avatarUrl) : null
  let blob: Blob
  try {
    blob = await canvasToBlob(paintCard(qr, opts, avatar))
  } catch {
    blob = await canvasToBlob(paintCard(qr, opts, null))
  }
  download(blob, qrFileName(opts.handle))
}
