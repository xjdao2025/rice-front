// Only transform known same-origin paths. External images, object URLs and the
// full-screen viewer keep their original source. No arbitrary resize parameters.
type Layout = 'avatar' | 'large' | 1 | 2 | 3

export function imagePreview(src: string, layout: Layout) {
  const avatar = typeof layout === 'string'
  const attachment = /^\/api\/attachments\/[a-z0-9]{13}$/.test(src)
  const pds = /^\/img\/(avatar|feed)\/(did:plc:[a-z2-7]+\/bafkrei[a-z2-7]+)$/.exec(src)
  if (!attachment && pds?.[1] !== (avatar ? 'avatar' : 'feed')) return null

  const small = avatar ? 96 : 400
  const large = avatar ? (attachment ? 192 : 256) : 800
  const low = attachment ? `${src}/preview/${small}.webp` : `/img/${avatar ? 'icon' : 'grid'}/${pds![2]}`
  const high = attachment ? `${src}/preview/${large}.webp` : src
  // Native lazy images can use the measured width. Older browsers use the grid estimate.
  const fallback = layout === 'avatar' ? '46px' : layout === 'large' ? '72px'
    : layout === 1 ? '(max-width: 760px) 90vw, 720px'
    : layout === 2 ? '(max-width: 760px) 44vw, 350px'
    : '(max-width: 760px) 29vw, 230px'
  return {
    src: layout === 1 || layout === 'large' ? high : low,
    srcSet: `${low} ${small}w, ${high} ${large}w`,
    sizes: `auto, ${fallback}`,
  }
}
