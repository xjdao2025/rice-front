/**
 * 日报「保存图片」长图。canvas 逻辑与 React 分开：报头 → 账目 → 总览 → 各节点段落 → 二维码引流区。
 *
 * 两遍画法：高度要先知道才能建 canvas。paintPoster(draw=false) 在 1080×1 的草稿画布上只量字、累加 y；
 * 拿到总高后建正式画布，paintPoster(draw=true) 用同一套代码真画，量和画不会对不上。
 */

import { canvasToBlob, loadImage, svgDataUrl } from '../grains/qr-export'
import type { Daily, DailyRef } from './data'
import { parseDailyDate } from './format'

export const POSTER_WIDTH = 1080
const MARGIN = 72
const CONTENT = POSTER_WIDTH - MARGIN * 2 // 936
const PAD = 48
const RADIUS = 36

/** 颜色（canvas 里写死十六进制，不读 CSS 变量）。 */
export const COLORS = {
  bg: '#F5F3EC',
  card: '#FFFEFA',
  tint: '#EEF3DF',
  text: '#173D2F',
  sub: '#52675E',
  weak: '#63776B',
  accent: '#1F5B43',
  line: '#E2E2DA',
  lineStrong: '#CFD5CC',
  gold: '#B87D2B',
} as const

export const FONT = '-apple-system, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", "Source Han Sans SC", system-ui, sans-serif'

export const POSTER_FAIL = '长图没生成出来，再点一次试试'

/** 二维码目标：先指正式站首页；日报页部署到正式站后可以改成带日期的那一期。 */
export function posterQrUrl(): string {
  return 'https://xjdao.xyz/'
}

/** 下载文件名：乡建日报-2026-11-27.png */
export function posterFileName(date: string): string {
  const safe = date.trim().replace(/[\\/:*?"<>|]/g, '-')
  return `乡建日报-${safe || 'daily'}.png`
}

/** 微信内置浏览器：不让下载文件，保存按钮换成「长按图片」。 */
export function isWeChatUA(userAgent: string): boolean {
  return /MicroMessenger/i.test(userAgent)
}

// ---------- 段落取数 ----------

/** 段落卡里的一条：事项（带引用行）或群消息摘录。 */
export type PosterBlock =
  | { kind: 'item'; title: string; ref: string | null; amount: string | null; closed: boolean }
  | { kind: 'chat'; text: string }

export type PosterSegment = {
  no: string
  name: string
  blocks: PosterBlock[]
  /** 这一段没画出来的条数，「还有 N 条，扫码看全文」 */
  more: number
  /** 有 node.id、没有群消息、也没有溢出行时画「今天没有群消息」 */
  foot: boolean
  /** 画出来的 chats 条数 > 0 才画「群里在说」组头 */
  chatHead: boolean
}

/**
 * 引用行：活动「活动 · 报名 N 稻米」、任务「任务 · 奖励 N 稻米/人」、
 * 谢谢卡「谢谢卡 · from 帮了 to」、帖子「帖子 · 作者」，后面用「 · 」接 meta。
 * 谢谢卡不接 meta：日报页标题本身就是那条事由，再拼一次会重复。
 * 已取消的整行前置「已取消 · 」，由调用方改成弱色。
 */
export function posterRefLine(ref: DailyRef | undefined): { ref: string | null; amount: string | null; closed: boolean } {
  if (!ref) return { ref: null, amount: null, closed: false }
  let head = ''
  let amount: string | null = null
  if (ref.type === 'event') {
    head = '活动 · 报名'
    if (ref.amount) amount = `${ref.amount.toLocaleString('en-US')} 稻米`
  } else if (ref.type === 'task') {
    head = '任务 · 奖励'
    if (ref.amount) amount = `${ref.amount.toLocaleString('en-US')} 稻米${ref.per ? `/${ref.per}` : ''}`
  } else if (ref.type === 'thanks') {
    head = `谢谢卡 · ${ref.from ?? ''} 帮了 ${ref.to ?? ''}`
  } else {
    head = `帖子 · ${ref.author ?? ''}`
  }
  const parts = [head + (amount ? ` ${amount}` : ''), ...(ref.type === 'thanks' ? [] : ref.meta)]
  const text = (ref.closed ? `${ref.closed} · ` : '') + parts.filter(Boolean).join(' · ')
  return { ref: text, amount, closed: Boolean(ref.closed) }
}

/**
 * 把 `day.segments` 切成要画的段落：最多前 8 段；每段 items 在前、chats 在后，
 * 合计最多 4 条，剩下的名额先给 items 再给 chats；没画出来的条数进 `more`。
 * 超过 8 段的节点数进 `moreSegments`，画一张兜底卡。
 */
export function posterSegments(day: Pick<Daily, 'segments'>, perSegment = 4, maxSegments = 8): { segments: PosterSegment[]; moreSegments: number } {
  const segments = day.segments.slice(0, maxSegments).map((segment, index) => {
    const items = segment.items.slice(0, perSegment)
    const chats = segment.chats.slice(0, Math.max(0, perSegment - items.length))
    const more = Math.max(0, segment.items.length + segment.chats.length - items.length - chats.length)
    const blocks: PosterBlock[] = [
      ...items.map((item) => ({ kind: 'item' as const, title: item.text, ...posterRefLine(item.ref) })),
      ...chats.map((text) => ({ kind: 'chat' as const, text })),
    ]
    return {
      no: String(index + 1).padStart(2, '0'),
      name: segment.node.name,
      blocks,
      more,
      foot: Boolean(segment.node.id) && segment.chats.length === 0 && more === 0,
      chatHead: chats.length > 0,
    }
  })
  return { segments, moreSegments: Math.max(0, day.segments.length - maxSegments) }
}

// ---------- 中文断行 ----------

/** 不能落在行首的标点 */
const NO_START = '，。、；：？！）」』》”’,.;:?!)'
/** 不能留在行尾的标点 */
const NO_END = '（「『《“‘('

export type Measure = (text: string) => number

/**
 * 按宽度断行：切块 → 贪心放。中文每字一块，连续英文/数字/符号合成一块（4000、6:30、xjdao.xyz 不断开）。
 * 标点不落行首（悬挂），左括号不留在行尾（挪到下一行）；比整行还长的单块退回按字符切。
 */
export function wrapText(text: string, maxWidth: number, measure: Measure): string[] {
  const tokens = text.match(/[A-Za-z0-9@#._\-\/:%]+|\s+|./gu) ?? []
  const lines: string[] = []
  let line = ''
  for (const token of tokens) {
    if (measure(line + token) <= maxWidth || (line !== '' && NO_START.includes(token))) {
      line += token
      continue
    }
    if (line === '' && measure(token) > maxWidth) {
      for (const ch of Array.from(token)) {
        if (line !== '' && measure(line + ch) > maxWidth) { lines.push(line); line = '' }
        line += ch
      }
      continue
    }
    let carry = ''
    const last = Array.from(line).at(-1) ?? ''
    if (NO_END.includes(last)) { carry = last; line = line.slice(0, -last.length) }
    if (line !== '') lines.push(line)
    line = carry + token.replace(/^\s+/, '')
  }
  if (line.trim() !== '') lines.push(line)
  return lines
}

/** 只留前 max 行；被截时最后一行从末尾删字，直到「行 + …」放得下。 */
export function clampLines(lines: string[], max: number, maxWidth: number, measure: Measure): string[] {
  if (lines.length <= max) return lines
  const kept = lines.slice(0, max)
  let tail = kept[max - 1] ?? ''
  while (tail !== '' && measure(tail + '…') > maxWidth) tail = Array.from(tail).slice(0, -1).join('')
  kept[max - 1] = `${tail}…`
  return kept
}

// ---------- 画字小工具 ----------

export function setFont(ctx: CanvasRenderingContext2D, weight: number, size: number, spacing = '0px') {
  ctx.font = `${weight} ${size}px ${FONT}`
  ctx.letterSpacing = spacing
}

function measureWith(ctx: CanvasRenderingContext2D): Measure {
  return (text) => ctx.measureText(text).width
}

/** roundRect 不可用时用 arcTo 手写四个角（Safari 16 以下）。 */
export function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  if (typeof ctx.roundRect === 'function') { ctx.roundRect(x, y, w, h, r); return }
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

/** 要画的日报字段：报头 / 账目 / 总览 / 各节点段落。 */
type PosterDay = Pick<Daily, 'nodes' | 'date' | 'empty' | 'empty_text' | 'ledger' | 'overview' | 'segments'>

// ---------- ① 报头 ② 双线 ③ 日期 ④ 细线 ----------

function paintMasthead(ctx: CanvasRenderingContext2D, top: number, draw: boolean, day: PosterDay): number {
  let y = top
  setFont(ctx, 650, 40)
  if (draw) {
    ctx.fillStyle = COLORS.accent
    ctx.fillText(`乡建日报 · ${day.nodes} 个节点`, MARGIN, y)
  }
  y += 48 + 24

  if (draw) {
    ctx.fillStyle = COLORS.text
    ctx.fillRect(MARGIN, y, CONTENT, 5)
    ctx.fillRect(MARGIN, y + 12, CONTENT, 2)
  }
  y += 14 + 36

  // 日数 150/720，右侧上行「11月 · 星期五」、下行年份
  const parsed = parseDailyDate(day.date)
  const dateDay = parsed ? String(parsed.day) : day.date
  setFont(ctx, 720, 150, '-3px')
  const dayWidth = measureWith(ctx)(dateDay)
  if (draw) {
    ctx.fillStyle = COLORS.text
    ctx.fillText(dateDay, MARGIN, y)
  }
  const metaX = MARGIN + dayWidth + 36
  setFont(ctx, 600, 48)
  if (draw && parsed) {
    ctx.fillStyle = COLORS.text
    ctx.fillText(`${parsed.month}月 · ${parsed.weekday}`, metaX, y + 22)
  }
  setFont(ctx, 400, 40)
  if (draw && parsed) {
    ctx.fillStyle = COLORS.weak
    ctx.fillText(String(parsed.year), metaX, y + 80)
  }
  y += 150 + 36

  if (draw) {
    ctx.fillStyle = COLORS.line
    ctx.fillRect(MARGIN, y, CONTENT, 2)
  }
  return y + 2
}

/** 星期几用日报页同一个工具算，避免两边写两套。 */
// ---------- ⑤ 账目四栏 ----------

function paintLedger(ctx: CanvasRenderingContext2D, top: number, draw: boolean, day: PosterDay): number {
  if (day.empty) {
    setFont(ctx, 600, 46)
    if (draw) {
      ctx.fillStyle = COLORS.sub
      ctx.fillText(day.empty_text ?? '今天没有新动态', MARGIN, top + 36)
    }
    return top + 36 + 56
  }
  const cells = day.ledger ?? []
  if (!cells.length) return top
  const col = CONTENT / cells.length
  const laneTop = top
  cells.forEach((cell, index) => {
    const centerX = MARGIN + col * index + col / 2
    const valueText = String(cell.value)
    const ofText = cell.of ? `/${cell.of}` : ''
    setFont(ctx, 720, 64)
    const valueWidth = measureWith(ctx)(valueText)
    setFont(ctx, 400, 40)
    const ofWidth = ofText ? measureWith(ctx)(ofText) : 0
    if (!draw) return
    const startX = centerX - (valueWidth + ofWidth) / 2
    ctx.textAlign = 'left'
    setFont(ctx, 720, 64)
    ctx.fillStyle = COLORS.text
    ctx.fillText(valueText, startX, laneTop + 26)
    if (ofText) {
      setFont(ctx, 400, 40)
      ctx.fillStyle = COLORS.weak
      ctx.fillText(ofText, startX + valueWidth, laneTop + 55)
    }
    setFont(ctx, 400, 38)
    ctx.textAlign = 'center'
    ctx.fillStyle = COLORS.weak
    ctx.fillText(cell.label, centerX, laneTop + 112)
    ctx.textAlign = 'left'
    if (index > 0) {
      ctx.fillStyle = COLORS.line
      ctx.fillRect(MARGIN + col * index - 1, laneTop, 2, 168)
    }
  })
  return laneTop + 168
}

// ---------- ⑥ 总览（强调区） ----------

type BodyLine = { text: string; indent: number; bullet: boolean }

function paintOverview(ctx: CanvasRenderingContext2D, top: number, draw: boolean, day: PosterDay): number {
  const innerX = MARGIN + PAD
  const innerWidth = CONTENT - PAD * 2
  const lineHeight = 80
  const measure = measureWith(ctx)
  const lines: BodyLine[] = []

  setFont(ctx, 400, 46)
  for (const text of wrapText(day.overview.intro ?? '', innerWidth, measure)) lines.push({ text, indent: 0, bullet: false })
  for (const item of day.overview.list ?? []) {
    wrapText(item, innerWidth - 46, measure).forEach((text, index) => lines.push({ text, indent: 46, bullet: index === 0 }))
  }
  for (const text of wrapText(day.overview.outro ?? '', innerWidth, measure)) lines.push({ text, indent: 0, bullet: false })

  const cardHeight = PAD + 48 + 16 + lines.length * lineHeight + PAD
  if (draw) {
    ctx.fillStyle = COLORS.tint
    roundRectPath(ctx, MARGIN, top, CONTENT, cardHeight, RADIUS)
    ctx.fill()
    setFont(ctx, 650, 40)
    ctx.fillStyle = COLORS.accent
    ctx.fillText('总览', innerX, top + PAD)
    setFont(ctx, 400, 46)
    ctx.fillStyle = COLORS.text
    let y = top + PAD + 48 + 16
    for (const line of lines) {
      ctx.fillText(line.text, innerX + line.indent, y)
      if (line.bullet) {
        ctx.fillStyle = COLORS.accent
        ctx.fillRect(innerX + 10, y + 17, 12, 12)
        ctx.fillStyle = COLORS.text
      }
      y += lineHeight
    }
  }
  return top + cardHeight
}

// ---------- ⑦ 各节点段落 ----------

/**
 * 每段一张白卡：序号 + 节点名，细线下面画事项 / 群消息 / 溢出行 / 空节点脚注。
 * 最多 8 段，更多节点画一张浅色兜底卡。返回最后一张卡的下边缘；和引流区之间的 64 由 paintFooter 自己留。
 */
function paintSegments(ctx: CanvasRenderingContext2D, top: number, draw: boolean, day: PosterDay): number {
  const { segments, moreSegments } = posterSegments(day)
  if (!segments.length) return top
  const innerX = MARGIN + PAD
  const innerWidth = CONTENT - PAD * 2
  const measure = measureWith(ctx)
  const wrapLines = (text: string, weight: number, size: number, width: number, max: number) => {
    setFont(ctx, weight, size)
    return clampLines(wrapText(text, width, measure), max, width, measure)
  }
  /** 一段文字按行盒竖直居中。 */
  const drawLine = (text: string, x: number, lineTop: number, lineHeight: number, weight: number, size: number, color: string, align: CanvasTextAlign = 'left') => {
    if (!draw) return
    setFont(ctx, weight, size)
    ctx.fillStyle = color
    ctx.textAlign = align
    ctx.textBaseline = 'middle'
    ctx.fillText(text, x, lineTop + lineHeight / 2)
    ctx.textAlign = 'left'
    ctx.textBaseline = 'top'
  }

  let y = top + 28
  for (const segment of segments) {
    const items = segment.blocks
      .filter((block): block is Extract<PosterBlock, { kind: 'item' }> => block.kind === 'item')
      .map((block) => ({
        ...block,
        titleLines: wrapLines(block.title, 600, 46, innerWidth, 3),
        refLines: block.ref ? wrapLines(block.ref, 400, 38, innerWidth, 2) : [],
      }))
    const chats = segment.blocks
      .filter((block): block is Extract<PosterBlock, { kind: 'chat' }> => block.kind === 'chat')
      .map((block) => wrapLines(block.text, 400, 44, innerWidth - 28, 3))

    let height = PAD + 72 + 28 + 2 + 28
    items.forEach((item, index) => {
      height += (index ? 36 : 0) + item.titleLines.length * 72
      if (item.refLines.length) height += 8 + item.refLines.length * 58
    })
    if (chats.length) {
      height += 36 + 56
      for (const lines of chats) height += 24 + lines.length * 72
    }
    if (segment.more) height += 28 + 56
    if (segment.foot) height += 28 + 56
    height += PAD

    if (draw) {
      // 阴影只作用于卡底：save → 设阴影 → 只 fill 圆角矩形 → restore，再画卡里的字
      ctx.save()
      ctx.shadowColor = 'rgba(23,61,47,.08)'
      ctx.shadowBlur = 32
      ctx.shadowOffsetY = 8
      ctx.fillStyle = COLORS.card
      roundRectPath(ctx, MARGIN, y, CONTENT, height, RADIUS)
      ctx.fill()
      ctx.restore()
    }

    let ty = y + PAD
    setFont(ctx, 650, 40)
    const noWidth = measure(segment.no)
    drawLine(segment.no, innerX, ty, 72, 650, 40, COLORS.weak)
    drawLine(segment.name, innerX + noWidth + 24, ty, 72, 720, 52, COLORS.text)
    ty += 72 + 28
    if (draw) {
      ctx.fillStyle = COLORS.line
      ctx.fillRect(innerX, ty, innerWidth, 2)
    }
    ty += 2 + 28

    items.forEach((item, index) => {
      if (index) ty += 36
      for (const line of item.titleLines) {
        drawLine(line, innerX, ty, 72, 600, 46, COLORS.text)
        ty += 72
      }
      if (!item.refLines.length) return
      ty += 8
      for (const line of item.refLines) {
        const color = item.closed ? COLORS.weak : COLORS.sub
        const at = item.amount && !item.closed ? line.indexOf(item.amount) : -1
        if (at < 0) {
          drawLine(line, innerX, ty, 58, 400, 38, color)
        } else {
          const head = line.slice(0, at)
          const tail = line.slice(at + item.amount!.length)
          setFont(ctx, 400, 38)
          const headWidth = measure(head)
          setFont(ctx, 650, 38)
          const amountWidth = measure(item.amount!)
          drawLine(head, innerX, ty, 58, 400, 38, color)
          drawLine(item.amount!, innerX + headWidth, ty, 58, 650, 38, COLORS.gold)
          drawLine(tail, innerX + headWidth + amountWidth, ty, 58, 400, 38, color)
        }
        ty += 58
      }
    })

    if (chats.length) {
      ty += 36
      drawLine('群里在说', innerX, ty, 56, 650, 40, COLORS.sub)
      ty += 56
      for (const lines of chats) {
        ty += 24
        if (draw) {
          ctx.fillStyle = COLORS.lineStrong
          ctx.fillRect(innerX, ty + 10, 5, lines.length * 72 - 20)
        }
        for (const line of lines) {
          drawLine(line, innerX + 28, ty, 72, 400, 44, COLORS.text)
          ty += 72
        }
      }
    }
    if (segment.more) {
      ty += 28
      drawLine(`还有 ${segment.more} 条，扫码看全文`, innerX, ty, 56, 600, 38, COLORS.accent)
      ty += 56
    }
    if (segment.foot) {
      ty += 28
      drawLine('今天没有群消息', innerX, ty, 56, 400, 38, COLORS.weak)
      ty += 56
    }

    y += height + 28
  }

  if (moreSegments) {
    if (draw) {
      ctx.fillStyle = COLORS.tint
      roundRectPath(ctx, MARGIN, y, CONTENT, 120, RADIUS)
      ctx.fill()
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      setFont(ctx, 600, 40)
      ctx.fillStyle = COLORS.accent
      ctx.fillText(`还有 ${moreSegments} 个节点有动态，扫码看全文`, POSTER_WIDTH / 2, y + 60)
      ctx.textAlign = 'left'
      ctx.textBaseline = 'top'
    }
    return y + 120
  }
  return y - 28
}

// ---------- ⑧ 引流区：二维码 + 一句话 ----------

const FOOTER_LINES = ['扫码打开乡建 DAO，', '看各地节点今天的事']

function paintFooter(ctx: CanvasRenderingContext2D, top: number, draw: boolean, qr: HTMLImageElement | null): number {
  const box = 336
  const innerTop = top + 64 + 2 + 64
  const textX = MARGIN + box + 48
  const textWidth = CONTENT - box - 48

  setFont(ctx, 720, 50)
  const measure = measureWith(ctx)
  const lines = clampLines(FOOTER_LINES.flatMap((text) => wrapText(text, textWidth, measure)), 4, textWidth, measure)

  if (draw) {
    ctx.fillStyle = COLORS.tint
    ctx.fillRect(0, top + 64, POSTER_WIDTH, 2 + 64 + box + 64)
    ctx.fillStyle = COLORS.accent
    ctx.fillRect(0, top + 64, POSTER_WIDTH, 2)
    ctx.fillStyle = '#FFFFFF'
    roundRectPath(ctx, MARGIN, innerTop, box, box, 24)
    ctx.fill()
    if (qr) ctx.drawImage(qr, MARGIN + 24, innerTop + 24, 288, 288)
    setFont(ctx, 720, 50)
    ctx.fillStyle = COLORS.text
    let y = innerTop + 20
    for (const line of lines) {
      ctx.fillText(line, textX, y)
      y += 72
    }
    // 金色短线 + 「乡建 DAO」。正式站日报页还没部署，先不印 /daily/<日期> 的小字。
    y += 28
    ctx.fillStyle = COLORS.gold
    ctx.fillRect(textX, y, 48, 4)
    y += 4 + 28
    setFont(ctx, 720, 44)
    ctx.fillStyle = COLORS.accent
    ctx.fillText('乡建 DAO', textX, y)
  }
  return top + 64 + 2 + 64 + box + 64
}

// ---------- 整张图 ----------

/**
 * 画（或只量）整张长图，返回总高。同一个函数跑两遍：draw=false 只量字，draw=true 真画。
 * 顺序：报头 → 账目 → 总览 → 各节点段落 → 引流区。
 */
export function paintPoster(ctx: CanvasRenderingContext2D, day: PosterDay, qr: HTMLImageElement | null, draw: boolean): number {
  ctx.textAlign = 'left'
  ctx.textBaseline = 'top'
  let y = 88
  y = paintMasthead(ctx, y, draw, day)
  y = paintLedger(ctx, y, draw, day)
  y = paintOverview(ctx, y + 40, draw, day)
  // 空日报不画段落；有内容时段落卡自己留 28 的卡间
  if (!day.empty) y = paintSegments(ctx, y, draw, day)
  y = paintFooter(ctx, y, draw, qr)
  return y
}

/** 生成长图（只用内存里的 canvas，不落 localStorage）。二维码由调用方从页面里取 <svg>。
 *  dataUrl 给预览 <img> 和缩略图，blob 给「保存到手机」；关闭预览层后两样都丢掉。 */
export async function renderPoster(day: Daily, qrSvg: Element): Promise<{ dataUrl: string; blob: Blob }> {
  const qr = await loadImage(svgDataUrl(qrSvg), false)
  const draft = document.createElement('canvas')
  draft.width = POSTER_WIDTH
  draft.height = 1
  const measureCtx = draft.getContext('2d')
  if (!measureCtx) throw new Error('浏览器不支持画布')
  const height = Math.ceil(paintPoster(measureCtx, day, qr, false))

  const canvas = document.createElement('canvas')
  canvas.width = POSTER_WIDTH
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('浏览器不支持画布')
  ctx.fillStyle = COLORS.bg
  ctx.fillRect(0, 0, POSTER_WIDTH, height)
  paintPoster(ctx, day, qr, true)
  return { dataUrl: canvas.toDataURL('image/png'), blob: await canvasToBlob(canvas) }
}
