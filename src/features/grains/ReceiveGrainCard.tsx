import { CopyButton } from '~/components/CopyButton'
import type { ReactNode } from 'react'
import QRCode from 'react-qr-code'

export function ReceiveGrainCard({ link, title, instructions, children }: { link: string; title: string; instructions: string; children: ReactNode }) {

  return <div className="page business-panel form-stack">
    <div className="grain-receive-card">
      <div className="grain-receive-qr"><QRCode value={link} size={180} title={title} /></div>
      {children}
    </div>
    <p>{instructions}</p>
    <a href={link} style={{ overflowWrap: 'anywhere' }}>{link}</a>
    <div className="form-actions"><CopyButton key={link} text={link} /></div>
  </div>
}
