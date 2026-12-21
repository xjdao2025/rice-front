import { createFileRoute } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'
import { LoginLink } from '~/features/session/LoginLink'
import { useStoredSession } from '~/features/session/session'
import { identifyFaucetUser } from '~/features/points/demo-faucet'

export const Route = createFileRoute('/point-demo-connect')({
  validateSearch: (search: Record<string, unknown>) => ({ state: String(search.state ?? '') }),
  component: Connect,
})

function Connect() {
  const { state } = Route.useSearch()
  const { session, isReady } = useStoredSession()
  const [error, setError] = useState(false)
  const form = useRef<HTMLFormElement>(null)
  const field = useRef<HTMLInputElement>(null)
  const token = session?.token
  useEffect(() => {
    if (!isReady || !token || !/^[a-f0-9]{64}$/.test(state)) return
    let active = true
    identifyFaucetUser({ data: { token, state } }).then(ticket => {
      if (active && field.current && form.current) {
        field.current.value = ticket
        form.current.submit()
      }
    }).catch(() => { if (active) setError(true) })
    return () => { active = false }
  }, [isReady, token, state])
  if (error || !/^[a-f0-9]{64}$/.test(state)) return <a href="https://point-demo.xjdao.net/faucet">返回积分商店重新登录</a>
  return <main><h1>登录积分商店</h1>
    {isReady && !session ? <LoginLink>使用 xjdao 账号登录</LoginLink> : <p>正在返回积分商店…</p>}
    <form ref={form} method="post" action="https://point-demo.xjdao.net/faucet/callback">
      <input ref={field} type="hidden" name="ticket" />
    </form>
  </main>
}
