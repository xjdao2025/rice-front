import { createServerFn } from '@tanstack/react-start'
import { backendData } from '~/lib/http'
import { credential, object, text } from '~/lib/validation'
import type { RiceUser } from '~/lib/models'

export const identifyFaucetUser = createServerFn({ method: 'POST' })
  .validator(object({ token: credential, state: text(64, 32) }))
  .handler(async ({ data }) => {
    const key = process.env.DEMO_FAUCET_HANDOFF_KEY
    if (!key || !/^[a-f0-9]{64}$/.test(data.state)) throw new Error('请从积分商店重新登录。')
    const user = await backendData<RiceUser>('/api/users/me', { token: data.token, cache: 'no-store' })
    const { createHmac } = await import('node:crypto')
    const payload = Buffer.from(JSON.stringify({ id: user.id, handle: user.handle, state: data.state, exp: Date.now() + 60000 })).toString('base64url')
    const signature = createHmac('sha256', key).update('point-demo-handoff:' + payload).digest('base64url')
    return payload + '.' + signature
  })
