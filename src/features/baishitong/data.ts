import { createServerFn } from '@tanstack/react-start'

import tipsJson from '~/content/tips.json'
import toolsJson from '~/content/tools.json'
import { publicAttachmentUrl } from '~/lib/attachments'
import { backend } from '~/lib/http'
import { object, text } from '~/lib/validation'

// 乡建百事通的数据：经验卡读 src/content/tips.json（每条都有公开出处）；
// 工具箱 = 官网 /api/apps + tools.json 里手工补的应用和往届作品。只读，打包进服务端产物。

export type TipNode = { id: string | null; name: string }
export type TipAuthor = { name: string; handle: string }
export type TipSource = { kind: string; label: string; url?: string }
export type Tip = {
  id: string
  sample: boolean
  question: string
  category: string
  tags: string[]
  steps: string[]
  fit: string
  node: TipNode
  author: TipAuthor
  source?: TipSource | null
  useful: number
  created_at: string
  link?: string
}

export type ToolApp = { id: string; name: string; desc: string; url: string; logo: string | null; from: 'api' | 'manual' }
export type ToolWorkLink = { label: string; url: string }
export type ToolWork = {
  id: string
  name: string
  desc: string
  by: string
  edition: string
  mine: boolean
  cover: string | null
  links: ToolWorkLink[]
  report: string | null
  sample: boolean
}
export type Toolbox = { apps: ToolApp[]; works: ToolWork[] }

// JSON 导入的字面量会被放宽成 string，这里按上面声明的类型收窄
const tips = tipsJson.tips as Tip[]
const toolsApps = toolsJson.apps as { id: string; name: string; desc: string; url: string }[]
const toolsWorks = toolsJson.works as ToolWork[]

export function loadTips(): Tip[] {
  return tips
}

export function loadTip(id: string): Tip | null {
  return tips.find((tip) => tip.id === id) ?? null
}

/** tools.json 手工应用（不带 logo）+ 往届作品，给入口卡首帧同步用。 */
export function loadToolboxJson(): Toolbox {
  return {
    apps: toolsApps.map((app) => ({ ...app, logo: null, from: 'manual' as const })),
    works: toolsWorks,
  }
}

export const getTips = createServerFn({ method: 'POST' }).handler(() => loadTips())

export const getTip = createServerFn({ method: 'POST' })
  .validator(object({ id: text(64, 1) }))
  .handler(({ data }) => loadTip(data.id))

type ApiApp = { id: string; name: string; position?: number | null; description?: string | null; url: string; logo: { url: string } | null }

/** 工具箱：并行取 /api/apps（失败返回空数组，不抛）+ tools.json 手工应用，合并成 { apps, works }。 */
export const getToolbox = createServerFn({ method: 'POST' }).handler(async (): Promise<Toolbox> => {
  const [result] = await Promise.allSettled([backend<{ data: ApiApp[] }>('/api/apps')])
  const apiApps: ToolApp[] = result.status === 'fulfilled'
    ? [...result.value.data]
        .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
        .map((app) => ({
          id: app.id,
          name: app.name,
          desc: app.description ?? '',
          url: app.url,
          logo: app.logo?.url ? publicAttachmentUrl(app.logo.url) : null,
          from: 'api' as const,
        }))
    : []
  return { apps: [...apiApps, ...loadToolboxJson().apps], works: toolsWorks }
})
