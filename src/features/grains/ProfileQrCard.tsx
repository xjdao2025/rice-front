import { Button } from '@astryxdesign/core/Button'
import { useRef, useState } from 'react'
import QRCode from 'react-qr-code'

import { authorDisplayName } from '~/lib/format'
import { publicAttachmentUrl } from '~/lib/attachments'
import { avatarUrl } from '~/lib/pds'
import type { SocialProfile } from '~/lib/models'

import { grainReceiveLink } from './PersonalGrainActions'
import { exportQrPng, QR_SAVE_FAILED } from './qr-export'

import './receive-qr.css'

const COPY_FAILED = '没能复制。请手动复制接收链接。'

/**
 * 自己的主页直接放收款码，省掉「进收款页再找二维码」。
 * 只在 ownProfile 时由 UserProfilePage 渲染；别人的主页保持原样。
 */
export function ProfileQrCard({ profile }: { profile: SocialProfile }) {
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [copied, setCopied] = useState(false)
  const [copyError, setCopyError] = useState('')
  const qrRef = useRef<HTMLDivElement>(null)
  const link = grainReceiveLink(typeof window === 'undefined' ? '' : window.location.origin, profile.did)
  const nickname = authorDisplayName(profile)

  // 拿不到 svg（比如被浏览器拦了二维码）就只给失败文案，不抛错
  const saveImage = async () => {
    const svg = qrRef.current?.querySelector('svg')
    if (!svg) { setSaveError(QR_SAVE_FAILED); return }
    setSaving(true); setSaveError('')
    try {
      await exportQrPng(svg, {
        handle: profile.handle,
        nickname,
        avatarUrl: profile.avatar ? publicAttachmentUrl(avatarUrl(profile.avatar)) : null,
      })
    } catch { setSaveError(QR_SAVE_FAILED) }
    finally { setSaving(false) }
  }

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(link)
      setCopyError(''); setCopied(true)
    } catch {
      setCopied(false); setCopyError(COPY_FAILED)
    }
  }

  return <section className="content-card profile-qr-card">
    <h2 className="profile-qr-title">我的收款码</h2>
    <div className="profile-qr-body">
      <div className="profile-qr-code" ref={qrRef}><QRCode value={link} size={140} title="我的收款码" /></div>
      <div className="profile-qr-copy">
        <strong>扫码送我稻米</strong>
        <span className="profile-qr-handle">@{profile.handle}</span>
        <p className="profile-qr-tip">打印出来贴在摊位上。</p>
      </div>
    </div>
    <div className="profile-qr-actions">
      <Button label={saving ? '正在生成…' : '保存图片'} variant="primary" isDisabled={saving} clickAction={saveImage} />
      <Button label="打印" variant="secondary" onClick={() => window.print()} />
    </div>
    {saveError && <p className="inline-error" role="alert">{saveError}</p>}
    <Button className="profile-qr-copy-link" label={copied ? '已复制接收链接' : '复制接收链接 ›'} variant="ghost" clickAction={copyLink} />
    {copyError && <p className="inline-error" role="alert">{copyError}</p>}
  </section>
}
