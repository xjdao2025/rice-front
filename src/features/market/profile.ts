import nodeNeeds from '~/content/node-needs.json'
import nodesProfile from '~/content/nodes-profile.json'

// 节点在地名片（按 /api/nodes 公开介绍整理）+ 节点缺人（示例）。读打包进 src/content 的 JSON，
// 不做运行时读写、不做本地存储。

export type NodeProfile = {
  id: string
  name: string
  handle: string
  province: string
  city: string
  place: string
  serve_areas: string[]
  type: string
  offers: string[]
  highlights: string[]
  summary: string
  youth_quote: string
  sample: boolean
}

export type NodeNeed = {
  id: string
  node_id: string
  sample: boolean
  text: string
  tags: string[]
  provide: string
  stay: string
}

// JSON 导入的字面量会被放宽，这里按上面声明的类型收窄
const profiles = (nodesProfile as { nodes: NodeProfile[] }).nodes
const needs = (nodeNeeds as { needs: NodeNeed[] }).needs

/** 按节点 id 找名片；查不到（新加入的节点）返回 null。 */
export function profileById(id: string): NodeProfile | null {
  return profiles.find((profile) => profile.id === id) ?? null
}

/** 按账号 handle 找名片；一律小写比较（接口里有 YunNanYFGX、GreenFingers 这类大小写混写）。 */
export function profileByHandle(handle: string): NodeProfile | null {
  const target = (handle ?? '').toLowerCase()
  return profiles.find((profile) => profile.handle.toLowerCase() === target) ?? null
}

/** 挂着「我们缺人」的节点数（市集节点栏底部那行用）。 */
export const nodeNeedCount = new Set(needs.map((need) => need.node_id)).size

/** 节点挂着的「我们缺人」需求；没有返回 null。 */
export function needByNode(id: string): NodeNeed | null {
  return needs.find((need) => need.node_id === id) ?? null
}

/** 地区归属：返回省名，province 为空统一返回 'multi'（地名戳里的「全国 / 线上 / 多地」见 stampText）。 */
export function regionOf(profile: NodeProfile): string {
  return profile.province ? profile.province : 'multi'
}

export type RegionChip = { region: string; label: string; count: number }

/** 地区胶囊：按节点数从多到少、同数按拼音；'multi' 固定最后，胶囊写「全国·线上」。 */
export function regionChips(nodes: NodeProfile[]): RegionChip[] {
  const count: Record<string, number> = {}
  for (const node of nodes) {
    const region = regionOf(node)
    count[region] = (count[region] ?? 0) + 1
  }
  const keys = Object.keys(count)
    .filter((key) => key !== 'multi')
    .sort((a, b) => (count[b] - count[a]) || a.localeCompare(b, 'zh-CN'))
  if ('multi' in count) keys.push('multi')
  return keys.map((region) => ({
    region,
    label: region === 'multi' ? '全国·线上' : region,
    count: count[region],
  }))
}

export type StampText = { top: string; bottom: string; multi: boolean }

/** 地名戳两行：上行省 / 全国 / 线上 / 多地；下行 city，city 空或与省同名只显示上行。 */
export function stampText(profile: NodeProfile): StampText {
  if (profile.province) {
    const bottom = profile.city && profile.city !== profile.province ? profile.city : ''
    return { top: profile.province, bottom, multi: false }
  }
  const areas = (profile.serve_areas ?? []).join('')
  const top = areas.includes('全国') ? '全国' : areas.includes('线上') ? '线上' : '多地'
  return { top, bottom: '', multi: true }
}

/** 市集「节点」栏用的 29 个节点：type 不是「荣誉节点」「平台」，按 JSON 原顺序。 */
export function marketNodes(): NodeProfile[] {
  return profiles.filter((profile) => profile.type !== '荣誉节点' && profile.type !== '平台')
}
