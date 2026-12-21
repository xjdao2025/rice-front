import { imagePreview } from '~/lib/previews'
import { useState } from 'react'
import { publicAttachmentUrl } from '~/lib/attachments'
import { avatarUrl } from '~/lib/pds'

export function Avatar({ name, src, size = 'normal' }: { name: string; src?: string | null; size?: 'normal' | 'large' }) {
  const [failedPreview, setFailedPreview] = useState<string | null>(null)
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const imageUrl = src ? (/^(blob:|data:)/.test(src) ? src : publicAttachmentUrl(avatarUrl(src))) : null
  const preview = imageUrl && imageUrl !== failedPreview ? imagePreview(imageUrl, size === 'large' ? 'large' : 'avatar') : null
  const initial = Array.from(name.trim())[0]?.toUpperCase() || '?'

  return <span className={`avatar avatar--${size}`} aria-hidden="true">
    {imageUrl && imageUrl !== failedSrc
      ? <img {...(preview ?? { src: imageUrl })} alt="" loading="lazy" decoding="async"
          onError={() => preview ? setFailedPreview(imageUrl) : setFailedSrc(imageUrl)} />
      : <span className="avatar-initial">{initial}</span>}
  </span>
}
