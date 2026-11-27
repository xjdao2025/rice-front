import type { PostCategory, PostView } from '~/lib/models'

export const ACTIVITY_PARTICIPATION_TEXT = '参与活动'

export const POST_CATEGORIES = {
  post: {
    label: '帖子',
    fields: [],
  },
  activity: {
    label: '活动',
    fields: [
      { key: 'deadline', label: '截止时间' },
      { key: 'location', label: '活动地点' },
      { key: 'conditions', label: '参与条件' },
    ],
  },
  product: {
    label: '商品',
    fields: [
      { key: 'price', label: '参考稻米' },
      { key: 'availability', label: '可用状态' },
      { key: 'fulfillment', label: '履约说明' },
    ],
  },
} as const

/**
 * 首页 banner 下的常用标签，只为兼容旧帖：旧前端发帖时自动插入这三个话题，
 * 点了就在首页按标签筛这些帖子。**不指向**新的活动 / 任务模块 —— 那些不是帖子。
 */
export const PLAZA_TAGS = ['活动', '任务', '商品', '谢谢', '乡建日报'] as const
export type PlazaTag = typeof PLAZA_TAGS[number]
export const isPlazaTag = (value: unknown): value is PlazaTag => PLAZA_TAGS.includes(value as PlazaTag)

export function postTags(text: string) {
  return [...new Set(text.match(/#[\p{L}\p{N}_-]+/gu) ?? [])]
}

export function hasPostTag(text: string, tag: string) {
  const expected = (tag.startsWith('#') ? tag : `#${tag}`).toLocaleLowerCase()
  return postTags(text).some((value) => value.toLocaleLowerCase() === expected)
}

export function postCategory(record: PostView['record']): PostCategory {
  return record.xjdaoCategory === 'activity' || record.xjdaoCategory === 'product'
    ? record.xjdaoCategory
    : 'post'
}

export function postFieldValues(text: string, category: PostCategory) {
  const values: Record<string, string> = {}
  for (const field of POST_CATEGORIES[category].fields) {
    const prefix = `${field.label}：`
    const line = text.split('\n').find((value) => value.startsWith(prefix))
    if (line) values[field.key] = line.slice(prefix.length).trim()
  }
  return values
}

export function postDisplayText(text: string, category: PostCategory) {
  const fields = POST_CATEGORIES[category].fields
  return text
    .split('\n')
    .filter((line) => !fields.some((field) => line.startsWith(`${field.label}：`)))
    .join('\n')
    .trim()
}

export function formatPostFieldValue(key: string, value?: string) {
  if (!value) return '—'
  return key === 'deadline' ? value.replace('T', ' ') : value
}

// 网址只认 ASCII 字符，紧跟的中文不会被吞进去；末尾的标点不算网址
const URL_PATTERN = /https?:\/\/[\w\-.~:/?#[\]@!$&'()*+,;=%]+[\w/#=&%~+-]/
const TAG_PATTERN = /#[\p{L}\p{N}_-]+/u

/** 正文切成纯文本、标签、网址三种片段。网址先匹配，网址里的 `#` 不会被当成标签。 */
export function postTextParts(text: string) {
  return text
    .split(new RegExp(`(${URL_PATTERN.source}|${TAG_PATTERN.source})`, 'gu'))
    .filter(Boolean)
    .map((value) => ({
      value,
      kind: new RegExp(`^${URL_PATTERN.source}$`, 'u').test(value) ? 'link' as const
        : new RegExp(`^${TAG_PATTERN.source}$`, 'u').test(value) ? 'tag' as const
        : 'text' as const,
    }))
}

const tagSegment = () => new RegExp(`(${URL_PATTERN.source}|${TAG_PATTERN.source})`, 'gu')
const tagOnly = new RegExp(`^${TAG_PATTERN.source}$`, 'u')
const tagEncoder = new TextEncoder()
const TAG_MAX_CHARS = 64   // lexicon maxGraphemes
const TAG_MAX_BYTES = 640  // lexicon maxLength
const TAG_MAX_RECORD_TAGS = 8 // lexicon maxLength of tags array

/** 下标是 UTF-16 位置，写进 record 前还要换成 UTF-8 字节偏移。 */
export type PostTagMatch = { value: string; start: number; end: number }

/** 正文里每个话题的位置；URL 里的 `#` 不算（与 postTextParts 同一套切分）。 */
export function postTagMatches(text: string): PostTagMatch[] {
  const matches: PostTagMatch[] = []
  for (const match of text.matchAll(tagSegment())) {
    if (!tagOnly.test(match[0])) continue
    matches.push({ value: match[0], start: match.index, end: match.index + match[0].length })
  }
  return matches
}

/** 孤立代理项：UTF-8 编码后长度会和原文对不上，偏移无意义。 */
export function hasUnpairedSurrogate(text: string) {
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i)
    if (code >= 0xd800 && code <= 0xdbff) {
      const next = text.charCodeAt(i + 1)
      if (!(next >= 0xdc00 && next <= 0xdfff)) return true
      i++
    } else if (code >= 0xdc00 && code <= 0xdfff) return true
  }
  return false
}

export type PostTagFacet = {
  index: { byteStart: number; byteEnd: number }
  features: Array<{ $type: 'app.bsky.richtext.facet#tag'; tag: string }>
}

/** byteStart/byteEnd 是 UTF-8 字节偏移，不是字符下标。按匹配顺序累计前缀字节，不重复编码整段。 */
export function postTagFacets(text: string): PostTagFacet[] {
  if (hasUnpairedSurrogate(text)) return []
  const textByteLength = tagEncoder.encode(text).length
  const facets: PostTagFacet[] = []
  let byteCursor = 0
  let charCursor = 0
  for (const match of postTagMatches(text)) {
    const byteStart = byteCursor + tagEncoder.encode(text.slice(charCursor, match.start)).length
    const byteEnd = byteStart + tagEncoder.encode(match.value).length
    byteCursor = byteEnd
    charCursor = match.end
    const tag = match.value.slice(1)
    // 越界防御：byteEnd 不允许超过正文 UTF-8 总长（lexicon 不校验这一点，算错会静默写进去）
    if (byteEnd > textByteLength) continue
    if ([...tag].length > TAG_MAX_CHARS || tagEncoder.encode(tag).length > TAG_MAX_BYTES) continue
    facets.push({ index: { byteStart, byteEnd }, features: [{ $type: 'app.bsky.richtext.facet#tag', tag }] })
  }
  return facets
}

/** `tags` 数组：按小写去重、保留首次出现的原样大小写、最多 8 个。 */
export function postRecordTags(text: string): string[] {
  if (hasUnpairedSurrogate(text)) return []
  const tags: string[] = []
  const seen = new Set<string>()
  for (const match of postTagMatches(text)) {
    const tag = match.value.slice(1)
    const key = tag.toLowerCase()
    if (seen.has(key) || [...tag].length > TAG_MAX_CHARS || tagEncoder.encode(tag).length > TAG_MAX_BYTES) continue
    seen.add(key)
    tags.push(tag)
    if (tags.length === TAG_MAX_RECORD_TAGS) break
  }
  return tags
}
