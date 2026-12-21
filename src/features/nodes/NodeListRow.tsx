import { Button } from '@astryxdesign/core/Button'
import { Link, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { Avatar } from '~/components/Avatar'
import { errorMessage } from '~/lib/util'
import { LoginLink } from '../session/LoginLink'
import { useStoredSession } from '../session/session'
import { applyToNode, type DirectoryNode } from './api'

export function NodeListRow({ node }: { node: DirectoryNode }) {
  const { session } = useStoredSession()
  const navigate = useNavigate()
  const [submitted, setSubmitted] = useState<{ token: string; applicationId: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const pending = node.my_application?.status === 'pending' || (submitted !== null && submitted.token === session?.token && submitted.applicationId !== node.my_application?.id)
  const unavailable = !!node.role || pending || !node.owner
  const apply = async () => {
    if (!session || busy || unavailable) return
    setBusy(true); setError('')
    try {
      const updated = await applyToNode({ data: { token: session.token, nodeId: node.id, reason: '' } })
      if (updated.my_application) setSubmitted({ token: session.token, applicationId: updated.my_application.id })
      window.dispatchEvent(new Event('rice-changed'))
    } catch (e) { setError(errorMessage(e, '申请提交失败')) } finally { setBusy(false) }
  }
  return <li className="profile-menu-row node-directory-row">
    <Link to="/nodes/$nodeId" params={{ nodeId: node.id }} className="node-directory-identity"><Avatar name={node.name} src={node.logo?.url} /><strong>{node.name}</strong></Link>
    <div className="node-directory-actions">
      {!session && !unavailable ? <LoginLink className="primary-link">申请加入</LoginLink> : <Button label={node.role ? '已加入' : pending ? '申请中' : !node.owner ? '暂未开放' : '申请加入'} variant="primary" size="sm" isDisabled={unavailable || busy} isLoading={busy} clickAction={apply} />}
      <Button label="查看介绍" variant="secondary" size="sm" onClick={() => void navigate({ to: '/nodes/$nodeId', params: { nodeId: node.id } })} />
    </div>
    {error && <p className="inline-error" role="alert">{error}</p>}
  </li>
}
