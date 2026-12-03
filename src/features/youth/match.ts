import type { NodeProfile } from '~/features/market/profile'

// 想来乡村的年轻人：纯函数 + 常量。技能归组、对得上匹配、邀请文案都在这里算，不调 AI。

export type Youth = {
  id: string
  alias: string
  age: string
  from: string
  story: string
  skills: string[]
  wants: string
  stay: string
  tags: string[]
  offer: string
  sample: boolean
  handle?: string
}

export type YouthFile = { note: string; people: Youth[] }

/** 节点缺人的最小形状（匹配与文案只用到这些字段）。 */
export type NeedLike = {
  node_id: string
  text: string
  tags: string[]
  provide: string
  stay: string
}

export type SkillGroup = { key: string; name: string; words: string[] }

/** 技能组：人物 tags+skills 拼起来按关键词归组，命中任意一个即归入。 */
export const SKILL_GROUPS: SkillGroup[] = [
  { key: 'farm', name: '种地', words: ['种植', '农学', '园艺', '温室', '学徒', '学种地', '短工', '茶园', '育苗'] },
  { key: 'video', name: '拍摄卖货', words: ['短视频', '直播', '电商', '摄影', '纪录片'] },
  { key: 'ops', name: '运营文字', words: ['运营', '公众号', '项目管理', '文字写作', '文案', '财务'] },
  { key: 'design', name: '设计', words: ['设计', '空间改造', '民宿'] },
  { key: 'edu', name: '教育活动', words: ['教育', '课程', '亲子', '活动组织'] },
  { key: 'tech', name: '技术账目', words: ['程序员', '数字化', '小程序', '成本', 'Excel'] },
]

/** 人物 tags+skills 拼成一个字符串，用来做关键词归组。 */
function groupText(person: Youth): string {
  return [...person.tags, ...person.skills].join(' ')
}

/** 人物归属的技能组 key；一人可多组。 */
export function groupsOf(person: Youth): string[] {
  const text = groupText(person)
  return SKILL_GROUPS.filter((group) => group.words.some((word) => text.includes(word))).map((group) => group.key)
}

/** 匹配用的文本池：tags + skills + offer。 */
function matchText(person: Youth): string {
  return [...person.tags, ...person.skills, person.offer].join(' ')
}

/** 命中的需求词（按 need.tags 顺序，未截断）。 */
export function matchWords(person: Youth, need: NeedLike): string[] {
  const text = matchText(person)
  return need.tags.filter((word) => text.includes(word))
}

/** 对得上分数 = need.tags 中出现在 person tags+skills+offer 文本里的个数。 */
export function matchScore(person: Youth, need: NeedLike): number {
  return matchWords(person, need).length
}

const INVITE_MAX = 300

/** 邀请文案，不超过 300 字；超长时截 wants。地点 = 省 + 市（市与省同名则省）+ 具体地方。 */
export function inviteText(person: Youth, need: NeedLike, node: NodeProfile): string {
  const where = [node.province, node.city && node.city !== node.province ? node.city : '', node.place].filter(Boolean).join('')
  const want = person.wants.replace(/^想/, '')
  const render = (w: string) =>
    `${person.alias}你好！我们是${node.name}（${where}）。在乡建DAO官网看到你的来信，你说想${w}。\n` +
    `我们这边${need.text}，${need.provide}。\n` +
    `想请你来待${need.stay}，先在微信上聊聊？\n` +
    `—— ${node.name}`
  const full = render(want)
  if (Array.from(full).length <= INVITE_MAX) return full
  const room = Math.max(0, INVITE_MAX - Array.from(render('')).length)
  const chars = Array.from(want)
  const keep = Math.max(0, room - 1)
  return render(keep ? `${chars.slice(0, keep).join('')}…` : '')
}
