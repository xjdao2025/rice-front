import { createServerFn } from '@tanstack/react-start'

import { backend, backendData, withQuery } from '~/lib/http'
import type { RicePublicUser } from '~/lib/models'
import { withAvatars } from '../social/api'
import { credential, id, integer, object, optional, text } from '~/lib/validation'

export type WalletEntry = { id: string; kind: 'reserved' | 'refunded' | 'grant' | 'gift' | 'reward' | 'task_reward' | 'event_fee' | 'community_fund'; amount: number; memo?: string | null; subject_uri: string | null; inserted_at: string; from_user: Pick<RicePublicUser, 'id' | 'nickname' | 'handle'> | null; to_user: Pick<RicePublicUser, 'id' | 'nickname' | 'handle'> | null; from_node?: { id: string; name: string } | null; to_node?: { id: string; name: string } | null }
export type RiceWallet = { balance: number; frozen: number; earned: number; entries: WalletEntry[]; next_cursor?: string | null }
export type WalletSummary = Pick<RiceWallet, 'balance' | 'frozen' | 'earned'>
const walletOwner = { token: credential, nodeId: optional(id) }
export function walletPath(nodeId?: string) {
  return nodeId ? `/api/nodes/${encodeURIComponent(nodeId)}/wallet` : '/api/wallet'
}
export const getWalletSummary = createServerFn({ method: 'POST' })
  .validator(object(walletOwner))
  .handler(({ data }) => backendData<WalletSummary>(walletPath(data.nodeId) + '?view=summary', { token: data.token }))
export const getWalletBalance = createServerFn({ method: 'POST' })
  .validator(object(walletOwner))
  .handler(({ data }) => backendData<Pick<WalletSummary, 'balance' | 'frozen'>>(walletPath(data.nodeId) + '?view=balance', { token: data.token }))
export const getWallet = createServerFn({ method: 'POST' })
  .validator(object({ token: credential, before: optional(id), nodeId: optional(id) }))
  .handler(async ({ data }) => backendData<RiceWallet>(`/api/${data.nodeId ? `nodes/${encodeURIComponent(data.nodeId)}/wallet` : 'wallet'}${data.before ? `?before=${encodeURIComponent(data.before)}` : ''}`, { token: data.token }))
export function walletEntryIncoming(entry: WalletEntry, userId: string, nodeId?: string) { return entry.kind === 'refunded' || (entry.kind !== 'reserved' && (nodeId ? entry.to_node?.id === nodeId : entry.to_user?.id === userId)) }

type PersonalTransferInput = { token: string; to: string; amount: number; memo?: string; clientRequestId: string; nodeId?: string }
export type PersonalTransfer = { id: string; amount: number; to: Pick<RicePublicUser, 'id' | 'did' | 'handle' | 'nickname'> }
export async function requestPersonalTransfer(data: PersonalTransferInput) {
  if (!data.to.trim() || !Number.isSafeInteger(data.amount) || data.amount < 1) throw new Error('请选择送给谁，并输入正整数稻米数量。')
  // 带 nodeId 就是节点管理员从节点账户发出
  const path = data.nodeId ? `/api/nodes/${encodeURIComponent(data.nodeId)}/grain_transfers` : '/api/grain_transfers'
  const result = await backendData<PersonalTransfer>(path, {
    method: 'POST', token: data.token,
    json: { to: data.to.trim(), amount: data.amount, kind: 'gift', memo: data.memo?.trim(), client_request_id: data.clientRequestId },
  })
  if (!result?.id || result.amount !== data.amount || !result.to?.id || !result.to.handle) throw new Error('稻米送出结果不完整，请先查看稻米记录。')
  return result
}
export const sendPersonalGrains = createServerFn({ method: 'POST' })
  .validator(object({ token: credential, to: id, amount: integer(1, Number.MAX_SAFE_INTEGER), memo: optional(text(512)), clientRequestId: text(128, 1), nodeId: optional(id) }))
  .handler(({ data }) => requestPersonalTransfer(data))
type TransferRecipientInput = { token: string; identifier: string }
// 精确命中只有一个人(exact);否则是按昵称 / handle 找到的候选,可能为空
export type TransferRecipients = { exact: boolean; users: RicePublicUser[] }
export async function requestTransferRecipients(data: TransferRecipientInput): Promise<TransferRecipients> {
  const body = await backend<{ data: RicePublicUser[]; exact: boolean }>(withQuery('/api/grain_transfers/recipients', { q: data.identifier.trim().replace(/^@/, '') }), { token: data.token })
  return { exact: body.exact, users: await withAvatars(body.data) }
}
export const findTransferRecipients = createServerFn({ method: 'POST' })
  .validator(object({ token: credential, identifier: text(256, 1) }))
  .handler(({ data }) => requestTransferRecipients(data))

export const fundCommunity = createServerFn({ method: 'POST' })
  .validator(object({ token: credential, nodeId: id, amount: integer(1, Number.MAX_SAFE_INTEGER), clientRequestId: text(128, 1) }))
  .handler(async ({ data }) => backendData<{ id: string; amount: number }>(`/api/nodes/${encodeURIComponent(data.nodeId)}/fund`, {
    method: 'POST', token: data.token, json: { amount: data.amount, client_request_id: data.clientRequestId },
  }))
