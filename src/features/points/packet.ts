import { createServerFn } from '@tanstack/react-start'
import { backendData } from '~/lib/http'
import { credential, object, text } from '~/lib/validation'

export type Packet = { id: string; owner: string; title: string; total: number; each: number; start: number; end: number; digest: string; exp: number }

export async function verifyPacket(ticket: string, secret: string | undefined): Promise<Packet> {
  const { createHmac, timingSafeEqual } = await import('node:crypto')
  const [raw, mac, extra] = ticket.split('.')
  if (!secret || extra !== undefined || !raw || !mac || !/^[a-zA-Z0-9_-]{43}$/.test(mac)) throw new Error('无效红包')
  const expected = createHmac('sha256', secret).update('point-demo-packet:' + raw).digest('base64url')
  if (!timingSafeEqual(Buffer.from(expected), Buffer.from(mac))) throw new Error('签名无效')
  const p: Packet = JSON.parse(Buffer.from(raw, 'base64url').toString())
  if (!/^[a-f0-9]{32}$/.test(p.id) || !/^[a-f0-9]{64}$/.test(p.digest) ||
    ![p.total,p.each,p.start,p.end,p.exp].every(Number.isSafeInteger) || p.each < 1 || p.total < p.each ||
    p.total % p.each || p.end <= p.start || p.end * 1000 <= Date.now() || p.exp <= Date.now()) throw new Error('红包无效或已过期')
  return p
}

const input = object({ token: credential, ticket: text(2048,1) })
async function readDraft(data: {ticket:string;token:string}) {
  const p = await verifyPacket(data.ticket, process.env.DEMO_FAUCET_HANDOFF_KEY)
  const user = await backendData<{id:string}>('/api/users/me', {token:data.token,cache:'no-store'})
  if (user.id !== p.owner) throw new Error('账号不匹配')
  return p
}

export const previewPacket = createServerFn({method:'POST'}).validator(input).handler(async ({data}) => {
  const packet = await readDraft(data)
  const {balance} = await backendData<{balance:number}>('/api/wallet?view=balance',{token:data.token,cache:'no-store'})
  return {packet,balance}
})

export const fundPacket = createServerFn({method:'POST'}).validator(input).handler(async ({data}) => {
  const p = await readDraft(data)
  await backendData('/api/app-wallets',{method:'POST',token:data.token,json:{
    name:'packet-'+p.id,point_id:'rice',budget:p.total,starts_at:p.start,expires_at:p.end,credential_digest:p.digest,
  }})
  return p.id
})
