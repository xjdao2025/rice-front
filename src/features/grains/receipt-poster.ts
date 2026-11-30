/**
 * 送稻米记录图（1080×1440）。画布逻辑与 React 分开，交互在 ReceiptPosterButton.tsx。
 * 配色 / 字体 / 圆角 / 断行全部复用日报长图（features/daily/poster.ts），不另造一套。
 * 二维码指向收款人的公开主页（官网没有单笔转账的公开页面）。
 */

import { beijingDateTimeValue } from '~/lib/date-time'
import { getBadge } from '~/features/badges/catalog'
import type { Measure } from '../daily/poster'
import { COLORS, clampLines, roundRectPath, setFont, wrapText } from '../daily/poster'
import { canvasToBlob, loadAvatar, loadImage, svgDataUrl } from './qr-export'

export const RECEIPT_POSTER_WIDTH = 1080
export const RECEIPT_POSTER_HEIGHT = 1440
export const RECEIPT_POSTER_TITLE = '乡建 DAO · 送稻米记录'
export const RECEIPT_POSTER_FAIL = '记录图没生成出来，再点一次试试'
/** 底部那句话：必须排成一行（字号不够就缩，不留孤字）。 */
export const RECEIPT_POSTER_FOOTER = '扫码去乡建 DAO 看 TA 的主页和勋章'
/** 缩到下限仍放不下时的两行拆法：拆在「看 TA」前面，不拆字。 */
const FOOTER_FALLBACK = ['扫码去乡建 DAO', '看 TA 的主页和勋章']
const FOOTER_MAX_SIZE = 40
const FOOTER_MIN_SIZE = 24
const FOOTER_LINE = 58

/** 画布上只用静态图：动图 webp 在部分浏览器里 drawImage 会画空。按送稻米时选的徽章取静图。 */
export function receiptBadgeStill(badgeId?: string | null): string {
  return getBadge(badgeId).still
}

const MARGIN = 72
const CONTENT = RECEIPT_POSTER_WIDTH - MARGIN * 2
const RADIUS = 36
const MEMO_PAD = 44
const MEMO_LINE = 60

const TITLE_TOP = 88
const AVATAR_CX = 505
const AVATAR_CY = 290
const AVATAR_RADIUS = 72
const BADGE_CX = 605
const BADGE_CY = 340
const BADGE_RADIUS = 36
const HEADLINE_TOP = 424
const AMOUNT_TOP = 500
const MEMO_TOP = 700
const TIME_TOP = 1060
const FOOTER_TOP = 1120
const FOOTER_QR = 240
const FOOTER_QR_TOP = FOOTER_TOP + 56

export type ReceiptPosterData = {
  senderName: string
  senderAvatarUrl?: string | null
  recipientName: string
  recipientHandle?: string | null
  recipientDid?: string | null
  amount: number
  memo?: string | null
  /** 后端 inserted_at 或 ISO 串；解析不了就按现在 */
  time?: string
  /** 送稻米时选的专属徽章 id；记录图画它的静图，不传就用默认黑猫 */
  badgeId?: string | null
}

/** 二维码目标：收款人公开主页，有 handle 用 handle，没有用 did。固定正式站域名。 */
export function receiptPosterUrl(handle?: string | null, did?: string | null): string {
  const target = handle?.trim() || did?.trim() || ''
  return `https://xjdao.xyz/profile/${encodeURIComponent(target)}`
}

/** 「阿星 送给 阿禾」 */
export function receiptHeadline(senderName: string, recipientName: string): string {
  return `${senderName} 送给 ${recipientName}`
}

/** 「1,200 稻米」 */
export function receiptAmountLine(amount: number): string {
  return `${amount.toLocaleString('zh-CN')} 稻米`
}

/** 「11月28日 14:32」，北京时间；没有或解析不了就返回空串 */
export function receiptTime(value?: string): string {
  const valid = value && Number.isFinite(new Date(value).getTime()) ? value : Date.now()
  const [, , month, day, time] = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}:\d{2})$/.exec(beijingDateTimeValue(valid)) ?? []
  return month ? `${Number(month)}月${Number(day)}日 ${time}` : ''
}

/** 留言按宽度断行，最多 4 行，多的末尾补省略号。 */
export function receiptMemoLines(memo: string | null | undefined, maxWidth: number, measure: Measure, max = 4): string[] {
  const text = (memo ?? '').trim()
  if (!text) return []
  return clampLines(wrapText(text, maxWidth, measure), max, maxWidth, measure)
}

/** 下载文件名：送稻米记录-阿星.png */
export function receiptPosterFileName(name: string): string {
  const safe = name.trim().replace(/[\\/:*?"<>|]/g, '-')
  return `送稻米记录-${safe || 'grain'}.png`
}

/** 裁剪成圆并铺满（头像 / 徽章）。 */
function drawCircleImage(ctx: CanvasRenderingContext2D, image: HTMLImageElement, cx: number, cy: number, radius: number) {
  if (!image.width || !image.height) return
  ctx.save()
  ctx.beginPath()
  ctx.arc(cx, cy, radius, 0, Math.PI * 2)
  ctx.closePath()
  ctx.clip()
  const scale = Math.max((radius * 2) / image.width, (radius * 2) / image.height)
  const width = image.width * scale
  const height = image.height * scale
  ctx.drawImage(image, cx - width / 2, cy - height / 2, width, height)
  ctx.restore()
}

export type ReceiptPosterImages = {
  qr: HTMLImageElement
  avatar: HTMLImageElement | null
  badge: HTMLImageElement | null
}

/**
 * 从上到下：① 标题 ② 送出人头像 + 专属徽章 ③「X 送给 Y」 ④ 大字「N 稻米」
 * ⑤ 引号框起来的留言（≤4 行） ⑥ 时间 ⑦ 底部二维码 + 两行字。
 * 高度固定 1440，所以不需要日报长图那套先量后画。
 */
export function paintReceiptPoster(ctx: CanvasRenderingContext2D, data: ReceiptPosterData, images: ReceiptPosterImages) {
  ctx.textAlign = 'left'
  ctx.textBaseline = 'top'
  ctx.fillStyle = COLORS.bg
  ctx.fillRect(0, 0, RECEIPT_POSTER_WIDTH, RECEIPT_POSTER_HEIGHT)

  // ① 标题 + 金色短线
  setFont(ctx, 650, 40)
  ctx.fillStyle = COLORS.accent
  ctx.fillText(RECEIPT_POSTER_TITLE, MARGIN, TITLE_TOP)
  ctx.fillStyle = COLORS.gold
  ctx.fillRect(MARGIN, TITLE_TOP + 64, 96, 4)

  // ② 头像（画不出来就浅绿圆 + 首字）+ 右下角专属徽章
  if (images.avatar) {
    drawCircleImage(ctx, images.avatar, AVATAR_CX, AVATAR_CY, AVATAR_RADIUS)
  } else {
    ctx.beginPath()
    ctx.arc(AVATAR_CX, AVATAR_CY, AVATAR_RADIUS, 0, Math.PI * 2)
    ctx.fillStyle = COLORS.tint
    ctx.fill()
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    setFont(ctx, 720, 64)
    ctx.fillStyle = COLORS.text
    ctx.fillText(Array.from(data.senderName.trim())[0]?.toUpperCase() || '?', AVATAR_CX, AVATAR_CY + 2)
    ctx.textAlign = 'left'
    ctx.textBaseline = 'top'
  }
  ctx.beginPath()
  ctx.arc(BADGE_CX, BADGE_CY, BADGE_RADIUS + 6, 0, Math.PI * 2)
  ctx.fillStyle = '#FFFFFF'
  ctx.fill()
  if (images.badge) {
    drawCircleImage(ctx, images.badge, BADGE_CX, BADGE_CY, BADGE_RADIUS)
  } else {
    ctx.beginPath()
    ctx.arc(BADGE_CX, BADGE_CY, BADGE_RADIUS, 0, Math.PI * 2)
    ctx.fillStyle = COLORS.tint
    ctx.fill()
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    setFont(ctx, 650, 30)
    ctx.fillStyle = COLORS.accent
    ctx.fillText('专', BADGE_CX, BADGE_CY + 1)
    ctx.textAlign = 'left'
    ctx.textBaseline = 'top'
  }

  // ③「X 送给 Y」，名字长就缩字号
  const measure = (text: string) => ctx.measureText(text).width
  const headline = receiptHeadline(data.senderName, data.recipientName)
  let headlineSize = 56
  setFont(ctx, 600, headlineSize)
  while (measure(headline) > CONTENT && headlineSize > 34) {
    headlineSize -= 2
    setFont(ctx, 600, headlineSize)
  }
  ctx.textAlign = 'center'
  ctx.fillStyle = COLORS.text
  ctx.fillText(headline, RECEIPT_POSTER_WIDTH / 2, HEADLINE_TOP)

  // ④ 大字稻米
  const amountText = receiptAmountLine(data.amount)
  let amountSize = 128
  setFont(ctx, 720, amountSize)
  while (measure(amountText) > CONTENT && amountSize > 72) {
    amountSize -= 4
    setFont(ctx, 720, amountSize)
  }
  ctx.fillStyle = COLORS.accent
  ctx.fillText(amountText, RECEIPT_POSTER_WIDTH / 2, AMOUNT_TOP)
  ctx.textAlign = 'left'

  // ⑤ 留言：白卡 + 大引号，最多 4 行
  setFont(ctx, 400, 44)
  const memoWidth = CONTENT - MEMO_PAD * 2 - 56
  const memoLines = receiptMemoLines(data.memo, memoWidth, measure)
  if (memoLines.length) {
    const height = MEMO_PAD * 2 + memoLines.length * MEMO_LINE
    ctx.save()
    ctx.shadowColor = 'rgba(23,61,47,.08)'
    ctx.shadowBlur = 32
    ctx.shadowOffsetY = 8
    ctx.fillStyle = COLORS.card
    roundRectPath(ctx, MARGIN, MEMO_TOP, CONTENT, height, RADIUS)
    ctx.fill()
    ctx.restore()
    setFont(ctx, 720, 56)
    ctx.fillStyle = COLORS.gold
    ctx.fillText('「', MARGIN + MEMO_PAD, MEMO_TOP + MEMO_PAD - 8)
    setFont(ctx, 400, 44)
    ctx.fillStyle = COLORS.text
    let memoY = MEMO_TOP + MEMO_PAD
    for (const line of memoLines) {
      ctx.fillText(line, MARGIN + MEMO_PAD + 56, memoY)
      memoY += MEMO_LINE
    }
    // 右引号：和左引号同一套字号 / 颜色，接在最后一行末尾（「」在字身框里一个靠上右、一个靠下左，画上去正好成对）
    const lastLineTop = memoY - MEMO_LINE
    const lastLineWidth = ctx.measureText(memoLines[memoLines.length - 1] ?? '').width
    setFont(ctx, 720, 56)
    ctx.fillStyle = COLORS.gold
    ctx.fillText('」', MARGIN + MEMO_PAD + 56 + lastLineWidth + 4, lastLineTop - 8)
  }

  // ⑥ 时间
  const time = receiptTime(data.time)
  if (time) {
    ctx.textAlign = 'center'
    setFont(ctx, 400, 34)
    ctx.fillStyle = COLORS.weak
    ctx.fillText(time, RECEIPT_POSTER_WIDTH / 2, TIME_TOP)
    ctx.textAlign = 'left'
  }

  // ⑦ 底部：浅色带 + 二维码 + 两行字
  ctx.fillStyle = COLORS.tint
  ctx.fillRect(0, FOOTER_TOP, RECEIPT_POSTER_WIDTH, RECEIPT_POSTER_HEIGHT - FOOTER_TOP)
  ctx.fillStyle = COLORS.accent
  ctx.fillRect(0, FOOTER_TOP, RECEIPT_POSTER_WIDTH, 3)
  ctx.fillStyle = '#FFFFFF'
  roundRectPath(ctx, MARGIN, FOOTER_QR_TOP, FOOTER_QR, FOOTER_QR, 24)
  ctx.fill()
  ctx.drawImage(images.qr, MARGIN + 16, FOOTER_QR_TOP + 16, FOOTER_QR - 32, FOOTER_QR - 32)

  const textX = MARGIN + FOOTER_QR + 44
  const textWidth = RECEIPT_POSTER_WIDTH - MARGIN - textX
  // 这句话必须排成一行：40 号量出来超宽就一档档缩字号（下限 24），不折行留孤字。
  let footerSize = FOOTER_MAX_SIZE
  setFont(ctx, 650, footerSize)
  while (ctx.measureText(RECEIPT_POSTER_FOOTER).width > textWidth && footerSize > FOOTER_MIN_SIZE) {
    footerSize -= 2
    setFont(ctx, 650, footerSize)
  }
  // 缩到下限还放不下（这句话现在是固定文案，实际到不了这里）才拆成两行，拆在「看 TA」前面，不拆字。
  const footerLines = ctx.measureText(RECEIPT_POSTER_FOOTER).width > textWidth ? FOOTER_FALLBACK : [RECEIPT_POSTER_FOOTER]
  const footerY = FOOTER_QR_TOP + 24
  ctx.fillStyle = COLORS.text
  footerLines.forEach((line, index) => ctx.fillText(line, textX, footerY + index * FOOTER_LINE))
  // 金色短线与域名仍占原来「第二行」的位置，不随这句话的行数上下跑
  ctx.fillStyle = COLORS.gold
  ctx.fillRect(textX, footerY + FOOTER_LINE * 2 + 10, 48, 4)
  setFont(ctx, 720, 44)
  ctx.fillStyle = COLORS.accent
  ctx.fillText('xjdao.xyz', textX, footerY + FOOTER_LINE * 2 + 34)
}

/** 生成记录图。二维码由调用方从页面里隐藏的 <QRCode> 取 <svg>。 */
export async function renderReceiptPoster(data: ReceiptPosterData, qrSvg: Element): Promise<{ dataUrl: string; blob: Blob }> {
  const qr = await loadImage(svgDataUrl(qrSvg), false)
  const [avatar, badge] = await Promise.all([
    data.senderAvatarUrl ? loadAvatar(data.senderAvatarUrl) : Promise.resolve(null),
    loadImage(receiptBadgeStill(data.badgeId), false).catch(() => null),
  ])
  const canvas = document.createElement('canvas')
  canvas.width = RECEIPT_POSTER_WIDTH
  canvas.height = RECEIPT_POSTER_HEIGHT
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('浏览器不支持画布')
  paintReceiptPoster(ctx, data, { qr, avatar, badge })
  return { dataUrl: canvas.toDataURL('image/png'), blob: await canvasToBlob(canvas) }
}
