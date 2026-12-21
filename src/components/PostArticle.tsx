export function PostArticle({ embed }: { embed: unknown }) {
  if (!embed || typeof embed !== 'object' || !('external' in embed)) return null
  const article = embed.external
  if (!article || typeof article !== 'object' || !('uri' in article) || typeof article.uri !== 'string') return null
  let url: URL
  try { url = new URL(article.uri) } catch { return null }
  if (url.protocol !== 'https:' || url.username || url.password) return null
  const title = 'title' in article && typeof article.title === 'string' && article.title
  const description = 'description' in article && typeof article.description === 'string' && article.description
  return <aside className="form-card">
    <a href={url.href} target="_blank" rel="noopener noreferrer">{title || url.hostname}</a>
    {description && <p>{description}</p>}
    <small>{url.hostname}</small>
  </aside>
}
