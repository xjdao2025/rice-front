import type { RiceWallet } from '../grains/api'

export type Thanks = { fromName: string; memo: string; amount: number; at: string }

const partyName = (user: { nickname?: string | null; handle?: string } | null | undefined) =>
  user?.nickname || user?.handle || '一位伙伴'

/**
 * 没有公开的「收到的感谢」接口，只有本人登录能看自己的稻米流水。
 * 这里把 wallet 里的 gift 记录拆成「收到的」和「我送出的」，只留有留言的那些。
 */
export function thanksFromWallet(wallet: RiceWallet, userId: string): { received: Thanks[]; sent: Thanks[] } {
  const received: Thanks[] = []
  const sent: Thanks[] = []
  for (const entry of wallet.entries) {
    const memo = entry.memo?.trim()
    if (entry.kind !== 'gift' || !memo) continue
    if (entry.to_user?.id === userId) {
      received.push({ fromName: partyName(entry.from_user), memo, amount: entry.amount, at: entry.inserted_at })
    } else if (entry.from_user?.id === userId) {
      sent.push({ fromName: partyName(entry.to_user), memo, amount: entry.amount, at: entry.inserted_at })
    }
  }
  return { received, sent }
}
