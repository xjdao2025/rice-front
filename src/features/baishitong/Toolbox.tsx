import { ExternalLink, Wheat } from 'lucide-react'

import type { Toolbox as ToolboxData, ToolWork } from './data'

// 工具箱：应用 = 官网 /api/apps + tools.json 手工补的应用；作品 = 往届黑客松有公开报道的作品。

export function Toolbox({ toolbox }: { toolbox: ToolboxData }) {
  const { apps, works } = toolbox
  return <div>
    <h1 className="xj-toolbox-head">乡建工具箱</h1>
    <p className="xj-toolbox-sub">大家在用的应用，和黑客松做出来的作品</p>

    <div className="xj-section-title"><h2>应用 · {apps.length}</h2></div>
    <div className="xj-card xj-menu-card">
      {apps.map((app) => <a key={app.id} className="xj-menu-row xj-tool-row" href={app.url} target="_blank" rel="noopener noreferrer">
        <span className="xj-tool-logo">{app.logo ? <img src={app.logo} alt="" /> : app.from === 'api' ? <Wheat strokeWidth={1.75} aria-hidden="true" /> : app.name[0]}</span>
        <span className="xj-tool-row__copy">
          <span className="xj-menu-row__title xj-ellipsis">{app.name}</span>
          <span className="xj-menu-row__sub xj-ellipsis">{app.desc}</span>
        </span>
        <span className="xj-tool-row__right">{app.from === 'api' && <span className="xj-badge xj-badge--tint">官网</span>}<ExternalLink strokeWidth={1.75} aria-hidden="true" /></span>
      </a>)}
    </div>

    <div className="xj-section-title"><h2>黑客松作品 · {works.length}</h2></div>
    <div className="xj-card-stack">{works.map((work) => <WorkCard key={work.id} work={work} />)}</div>
  </div>
}

function WorkCard({ work }: { work: ToolWork }) {
  return <article className="xj-card">
    <div className="xj-image-placeholder xj-work__cover">
      {work.cover ? <img src={work.cover} alt="" /> : <span className="xj-work__initial">{work.name.replace('示例作品：', '')[0]}</span>}
    </div>
    <div className="xj-tip__head">
      <h3 className="xj-tip__q">{work.name}</h3>
      {work.mine ? <span className="xj-badge xj-badge--grain">本队</span> : <span className="xj-badge xj-badge--neutral">{work.edition}</span>}
    </div>
    <p className="xj-work__desc">{work.desc}</p>
    <p className="xj-work__by">{work.by} · {work.edition}</p>
    <div className="xj-work__actions">
      {work.links.map((link) => link.url.startsWith('/')
        ? <a key={link.url} className="xj-btn xj-btn--secondary xj-btn--sm" href={link.url}>{link.label}</a>
        : <a key={link.url} className="xj-btn xj-btn--secondary xj-btn--sm" href={link.url} target="_blank" rel="noopener noreferrer">{link.label}<ExternalLink strokeWidth={1.75} aria-hidden="true" /></a>)}
      {!work.links.length && work.report
        ? <a className="xj-btn xj-btn--secondary xj-btn--sm" href={work.report} target="_blank" rel="noopener noreferrer">看报道<ExternalLink strokeWidth={1.75} aria-hidden="true" /></a>
        : null}
    </div>
  </article>
}
