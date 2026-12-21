import { useEffect, useState } from 'react'
import { Link, Navigate } from '@tanstack/react-router'
import { ReceiveGrainCard } from './ReceiveGrainCard'
import { Avatar } from '~/components/Avatar'
import { LoadingState } from '~/components/LoadingState'
import { errorMessage } from '~/lib/util'
import { useStoredSession } from '../session/session'
import { getNode, type CommunityNode } from '../nodes/api'
import { CommunityFunding } from './GrainHistoryPage'

export function nodeFundLink(origin: string, nodeId: string) {
  return `${origin}/nodes/${encodeURIComponent(nodeId)}/fund`
}

function useNode(nodeId: string, token?: string) {
  const [node, setNode] = useState<CommunityNode | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    void getNode({ data: { id: nodeId, token } }).then((value) => { if (active) setNode(value) }).catch((reason) => { if (active) setError(errorMessage(reason, '节点暂时无法加载')) })
    return () => { active = false }
  }, [nodeId, token])
  return { node, error }
}

function NodeCard({ node }: { node: CommunityNode }) {
  return <><Avatar name={node.name} src={node.logo?.url} /><strong>{node.name}</strong></>
}

/** 节点的收稻米码:谁扫了都能把自己的稻米转入这个节点 */
export function NodeReceiveGrainPage({ nodeId }: { nodeId: string }) {
  const { session } = useStoredSession()
  const { node, error } = useNode(nodeId, session?.token)
  if (error) return <div className="page"><p className="inline-error" role="alert">{error}</p></div>
  if (!node) return <LoadingState label="正在加载节点…" className="page loading-line" />
  const link = nodeFundLink(typeof window === 'undefined' ? '' : window.location.origin, nodeId)
  return <ReceiveGrainCard link={link} title="节点收稻米码" instructions="请对方扫码或打开链接，把稻米转入这个节点。">
    <NodeCard node={node} />
  </ReceiveGrainCard>
}

/** 扫节点收稻米码打开的页面:把自己的稻米转入节点 */
export function NodeFundPage({ nodeId }: { nodeId: string }) {
  const { session } = useStoredSession()
  if (!session) return <Navigate to="/login" search={{ returnTo: nodeFundLink('', nodeId) }} replace />
  return <SignedInNodeFund key={nodeId} nodeId={nodeId} token={session.token} />
}

function SignedInNodeFund({ nodeId, token }: { nodeId: string; token: string }) {
  const { node, error } = useNode(nodeId, token)
  const [funded, setFunded] = useState<number | null>(null)
  if (error) return <div className="page"><p className="inline-error" role="alert">{error}</p></div>
  if (!node) return <LoadingState label="正在加载节点…" className="page loading-line" />
  return <div className="page business-panel form-stack">
    <div className="grain-receive-card"><NodeCard node={node} /></div>
    {funded === null
      ? <CommunityFunding nodeId={nodeId} token={token} startOpen onFunded={setFunded} />
      : <><strong role="status">已向「{node.name}」转入 {funded} 稻米</strong><Link to="/me/grains">查看我的稻米记录</Link></>}
  </div>
}
