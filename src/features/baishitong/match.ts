import type { Tip } from './data'

// 找答案：标签 + 同义词 + 关键词打分，不调 AI。

export type TipDraft = Omit<Tip, 'id'>
export type MatchEntry = { t: Tip; score: number; hits: string[] }
export type MatchResult = { list: MatchEntry[]; hits: string[] }

const SYN: Record<string, string[]> = {
  '研学': ['游学', '学校', '学生', '夏令营', '自然教育', '研学团'],
  '市集': ['集市', '摆摊', '赶集', '大集', '摊位'],
  '防冻': ['冻', '冷', '降温', '霜', '保温'],
  '大棚': ['棚', '温室'],
  '稻米': ['积分', '米粒'],
  '社群': ['群里', '群', '社区', '会员'],
  '冷清': ['没人说话', '不活跃', '没人理'],
  '卖不动': ['卖不完', '滞销', '剩货', '库存'],
  '认证': ['有机认证', 'PGS', '检测'],
}

const STOP = ['第一次', '我们', '大家', '一下', '什么', '怎么', '咋办', '如何', '怎样', '咋', '办', '弄', '搞', '呢', '吗', '啊', '呀', '吧', '要', '想', '能', '会', '啥', '的', '了', '我']

function normalize(q: string): string {
  let s = q.replace(/[\s，。！？、,.!?「」“”"'：:；;（）()#]/g, '')
  const add: string[] = []
  for (const [k, list] of Object.entries(SYN)) for (const w of [...list].sort((a, b) => b.length - a.length)) if (s.includes(w)) { add.push(k); break }
  for (const w of STOP) s = s.split(w).join(' ')
  return (s + ' ' + add.join(' ')).trim()
}

export function matchTips(q: string, tips: Tip[]): MatchResult {
  const n = normalize(q)
  if (!n) return { list: [], hits: [] }
  const words = n.split(/\s+/).filter(Boolean)
  const grams = new Set<string>()
  words.forEach((w) => { if (w.length <= 2) grams.add(w); else for (let i = 0; i < w.length - 1; i++) grams.add(w.slice(i, i + 2)) })
  const allHits = new Set<string>()
  const scored = tips.map((t) => {
    let score = 0
    const hits = new Set<string>()
    t.tags.forEach((tag) => { if (n.includes(tag)) { score += 3; hits.add(tag) } })
    if (n.includes(t.category)) { score += 2; hits.add(t.category) }
    grams.forEach((g) => { if (g.length < 2) return; if (t.question.includes(g)) { score += 1; hits.add(g) } else if ((t.steps.join('') + t.fit).includes(g)) { score += 0.5; hits.add(g) } })
    if (score >= 2) hits.forEach((h) => allHits.add(h))
    return { t, score, hits: [...hits] }
  }).filter((x) => x.score >= 2).sort((a, b) => b.score - a.score || (Number(a.t.sample) - Number(b.t.sample)) || b.t.useful - a.t.useful).slice(0, 5)
  return { list: scored, hits: [...allHits].filter((h) => h.length >= 2).slice(0, 3) }
}

/** 贴文章整理成草稿（按规则拆，不调 AI）：question = 标题截 24 字，steps = 正文按句号等切出的前 3 句，
 *  tags 留空、category「社群」；拆得不好看由用户在「改一改」里改。 */
export function draftFromArticle({ title, body, link, node }: { title: string; body: string; link?: string; node?: string }): TipDraft {
  const question = title.slice(0, 24)
  const steps = body.split(/[。！？；\n]/).map((s) => s.trim()).filter(Boolean).slice(0, 3)
  const name = node && node.trim() && node.trim() !== '不属于节点' ? node.trim() : '个人分享'
  return {
    sample: true,
    question,
    category: '社群',
    tags: [],
    steps,
    fit: '',
    node: { id: null, name },
    author: { name: '我', handle: '' },
    useful: 0,
    created_at: '',
    link: link || undefined,
  }
}
