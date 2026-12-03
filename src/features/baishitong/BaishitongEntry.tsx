import { Link } from '@tanstack/react-router'
import { BookOpen, ChevronRight, Wrench } from 'lucide-react'
import { useEffect, useState } from 'react'

import { getToolbox, loadTips, loadToolboxJson, type Toolbox } from './data'
import './baishitong.css'
import { useLocalTips } from './local'

const ASK_CHIPS = ['怎么办研学', '摊位费怎么定', '稻米能干啥']

/** 「乡建」页最上方的入口卡：标题行整行链接 + 三个常问胶囊 + 底部「工具箱」一行。 */
export function BaishitongEntry() {
  const localTips = useLocalTips()
  const [toolbox, setToolbox] = useState<Toolbox>(() => loadToolboxJson())
  useEffect(() => {
    let active = true
    void getToolbox().then((value) => { if (active) setToolbox(value) }).catch(() => undefined)
    return () => { active = false }
  }, [])

  const count = loadTips().length + localTips.length

  return <section className="xj-card xj-card--tint xj-bst-entry">
    <Link className="xj-bst-entry__head" to="/alliance/baishitong">
      <BookOpen strokeWidth={1.75} aria-hidden="true" />
      <span className="xj-bst-entry__title">乡建百事通</span>
      <span className="xj-bst-entry__more">{count} 条<ChevronRight strokeWidth={1.75} aria-hidden="true" /></span>
    </Link>
    <p className="xj-bst-entry__hint">遇到难处问一问，别的节点做过的办法都在这</p>
    <div className="xj-chip-row">
      {ASK_CHIPS.map((question) => <Link key={question} className="xj-chip" to="/alliance/baishitong" search={{ q: question }}>{question}</Link>)}
    </div>
    <Link className="xj-bst-entry__tools" to="/alliance/baishitong" search={{ tab: 'tools' }}>
      <Wrench strokeWidth={1.75} aria-hidden="true" />
      <span>工具箱　{toolbox.apps.length} 个应用 · {toolbox.works.length} 个作品</span>
      <ChevronRight strokeWidth={1.75} aria-hidden="true" />
    </Link>
  </section>
}
