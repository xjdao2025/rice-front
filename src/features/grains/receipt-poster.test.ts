import { expect, it, vi } from 'vitest'

import { getBadge } from '~/features/badges/catalog'

// 记录图的徽章静图靠 loadImage 拉，这里用假的，记下它收到的地址（同 daily/poster.test.ts 的假画布思路）
const hoisted = vi.hoisted(() => ({ loaded: [] as string[] }))
vi.mock('./qr-export', () => ({
  loadImage: async (src: string) => {
    hoisted.loaded.push(src)
    return { src, width: 100, height: 100 }
  },
  loadAvatar: async () => null,
  svgDataUrl: () => 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg"/>',
  canvasToBlob: async () => new Blob(),
}))

import {
  paintReceiptPoster,
  RECEIPT_POSTER_FOOTER,
  RECEIPT_POSTER_HEIGHT,
  RECEIPT_POSTER_TITLE,
  RECEIPT_POSTER_WIDTH,
  receiptAmountLine,
  receiptHeadline,
  receiptMemoLines,
  receiptPosterFileName,
  receiptPosterUrl,
  receiptTime,
  renderReceiptPoster,
} from './receipt-poster'

// 单测不跑真 canvas：measure 用「每个字符 1 宽」的假函数（同 daily/poster.test.ts）。
const measure = (text: string) => Array.from(text).length

it('记录图是 1080×1440，标题固定', () => {
  expect([RECEIPT_POSTER_WIDTH, RECEIPT_POSTER_HEIGHT]).toEqual([1080, 1440])
  expect(RECEIPT_POSTER_TITLE).toBe('乡建 DAO · 送稻米记录')
})

it('「送出人 送给 收款人」和「N 稻米」文案', () => {
  expect(receiptHeadline('阿星', '阿禾')).toBe('阿星 送给 阿禾')
  expect(receiptHeadline('小禾', 'Bob')).toBe('小禾 送给 Bob')
  expect(receiptAmountLine(12)).toBe('12 稻米')
  expect(receiptAmountLine(1200)).toBe('1,200 稻米')
})

it('时间按北京时间写成「11月28日 14:32」', () => {
  expect(receiptTime('2026-11-28T06:32:00Z')).toBe('11月28日 14:32')
  expect(receiptTime('2026-01-05T16:00:00Z')).toBe('1月6日 00:00')
  // 解析不了按现在，形状仍然是「N月N日 HH:MM」
  expect(receiptTime('not-a-date')).toMatch(/^\d{1,2}月\d{1,2}日 \d{2}:\d{2}$/)
})

it('留言按宽度换行，最多 4 行，空的留言不画', () => {
  expect(receiptMemoLines('谢谢你帮了我', 20, measure)).toEqual(['谢谢你帮了我'])
  expect(receiptMemoLines('', 20, measure)).toEqual([])
  expect(receiptMemoLines('   ', 20, measure)).toEqual([])
  expect(receiptMemoLines(null, 20, measure)).toEqual([])
  expect(receiptMemoLines(undefined, 20, measure)).toEqual([])
  // 去掉首尾空白再断行
  expect(receiptMemoLines('  TA 很靠谱 ', 20, measure)).toEqual(['TA 很靠谱'])
  expect(receiptMemoLines('一二三四五六', 2, measure)).toEqual(['一二', '三四', '五六'])
  // 超过 4 行：留前 4 行，第 4 行末尾删字补省略号
  expect(receiptMemoLines('一二三四五六七八九十', 2, measure)).toEqual(['一二', '三四', '五六', '七…'])
})

it('二维码指向收款人公开主页：有 handle 用 handle，没有用 did', () => {
  expect(receiptPosterUrl('alice.example', 'did:plc:abc')).toBe('https://xjdao.xyz/profile/alice.example')
  expect(receiptPosterUrl(' alice.example ', null)).toBe('https://xjdao.xyz/profile/alice.example')
  expect(receiptPosterUrl('', 'did:plc:abc')).toBe(`https://xjdao.xyz/profile/${encodeURIComponent('did:plc:abc')}`)
  expect(receiptPosterUrl(null, 'did:plc:abc')).toBe('https://xjdao.xyz/profile/did%3Aplc%3Aabc')
  // 固定正式站域名，不用当前 origin
  expect(receiptPosterUrl('alice.example', null).startsWith('https://xjdao.xyz/profile/')).toBe(true)
})

it('下载文件名带收款人名字，去掉路径分隔符', () => {
  expect(receiptPosterFileName('阿星')).toBe('送稻米记录-阿星.png')
  expect(receiptPosterFileName(' 阿星 ')).toBe('送稻米记录-阿星.png')
  expect(receiptPosterFileName('a/b:c')).toBe('送稻米记录-a-b-c.png')
  expect(receiptPosterFileName('')).toBe('送稻米记录-grain.png')
})

// 用一个只记录 fillText 的假画布，检查留言那层的引号成对（左边「、右边」），不跑真 canvas。
function drawnTexts(memo: string) {
  const drawn: Array<{ text: string; x: number; y: number; size: number }> = []
  let size = 16
  const ctx = {
    textAlign: 'left', textBaseline: 'top', fillStyle: '', letterSpacing: '',
    fillRect() {}, beginPath() {}, closePath() {}, arc() {}, moveTo() {}, lineTo() {}, arcTo() {},
    clip() {}, fill() {}, save() {}, restore() {}, drawImage() {},
    set font(value: string) {
      const match = /(\d+)px/.exec(value)
      if (match) size = Number(match[1])
    },
    get font() { return `${size}px` },
    measureText: (text: string) => ({ width: Array.from(text).length * size }),
    fillText(text: string, x: number, y: number) { drawn.push({ text, x, y, size }) },
  }
  paintReceiptPoster(ctx as unknown as CanvasRenderingContext2D, {
    senderName: '小禾', recipientName: '阿禾', amount: 12, memo,
  }, { qr: {} as HTMLImageElement, avatar: null, badge: null })
  return drawn
}

it('留言用成对的「」包起来：左引号在第一行前，右引号在最后一行末尾', () => {
  const drawn = drawnTexts('谢谢你帮了我')
  const quotes = drawn.filter((call) => call.text === '「' || call.text === '」')
  expect(quotes.map((call) => call.text)).toEqual(['「', '」'])
  const line = drawn.find((call) => call.text === '谢谢你帮了我')!
  // 左引号在文字左边，右引号在文字右边、同一行高度上
  expect(quotes[0].x).toBeLessThan(line.x)
  expect(quotes[1].x).toBeGreaterThan(line.x)
  expect(Math.abs(quotes[1].y - line.y)).toBeLessThan(40)

  // 没有留言时两个引号都不画
  expect(drawnTexts('').filter((call) => call.text === '「' || call.text === '」')).toEqual([])
})

it('底部那句话缩字号排成一行，不折行、不留孤字', () => {
  const drawn = drawnTexts('谢谢你帮了我')
  // 只有一次 fillText，且画的是整句话（没有折成两行）
  const calls = drawn.filter((call) => call.text.includes('主页和勋章'))
  expect(calls).toHaveLength(1)
  expect(calls[0].text).toBe(RECEIPT_POSTER_FOOTER)
  // 假画布每个字宽 = 字号；可用宽度 1080 - MARGIN - (MARGIN + 二维码 240 + 44)
  const available = 1080 - 72 - (72 + 240 + 44)
  const width = Array.from(calls[0].text).length * calls[0].size
  expect(width).toBeLessThanOrEqual(available)
  expect(calls[0].size).toBeGreaterThanOrEqual(24)
  expect(calls[0].size).toBeLessThanOrEqual(40)
  // 域名仍在原来的「第二行」位置，独立一行、不被这句话挤掉
  const domain = drawn.find((call) => call.text === 'xjdao.xyz')!
  expect(domain.y).toBeGreaterThan(calls[0].y)
})

it('记录图画的是选中徽章的静图，找不到的 id 回到默认黑猫', async () => {
  expect(getBadge('blackcat').still).toBe('/badges/blackcat-static.png')
  // 假画布：只记 drawImage 收到的图片地址
  const drawn: string[] = []
  let size = 16
  const ctx = {
    textAlign: 'left', textBaseline: 'top', fillStyle: '', letterSpacing: '',
    fillRect() {}, beginPath() {}, closePath() {}, arc() {}, moveTo() {}, lineTo() {}, arcTo() {},
    clip() {}, fill() {}, save() {}, restore() {},
    drawImage(image: { src?: string }) { if (image?.src) drawn.push(image.src) },
    set font(value: string) {
      const match = /(\d+)px/.exec(value)
      if (match) size = Number(match[1])
    },
    get font() { return `${size}px` },
    measureText: (text: string) => ({ width: Array.from(text).length * size }),
    fillText() {},
  }
  const canvas = { width: 0, height: 0, getContext: () => ctx, toDataURL: () => 'data:image/png;base64,' }
  vi.stubGlobal('document', { createElement: () => canvas })
  try {
    const base = { senderName: '小禾', recipientName: '阿麦', amount: 12 }
    await renderReceiptPoster({ ...base, badgeId: 'blackcat' }, {} as Element)
    expect(hoisted.loaded).toContain('/badges/blackcat-static.png')
    expect(drawn).toContain('/badges/blackcat-static.png')
    hoisted.loaded.length = 0
    await renderReceiptPoster({ ...base, badgeId: 'nope' }, {} as Element)
    expect(hoisted.loaded).toEqual(expect.arrayContaining(['/badges/blackcat-static.png']))
  } finally {
    vi.unstubAllGlobals()
  }
})
