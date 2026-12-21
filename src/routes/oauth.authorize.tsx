import { demoOrigin } from '~/features/points/demo-origin'
import { createFileRoute } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { ArrowRight, Fingerprint, LockKeyhole, UserRound } from 'lucide-react'
import '~/styles/oauth-consent.css'
import { LoginLink } from '~/features/session/LoginLink'
import { useStoredSession } from '~/features/session/session'
import { decideConsent, prepareRequest, readConsent } from '~/features/oauth/provider'

export const Route = createFileRoute('/oauth/authorize')({
  headers: () => ({ 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer',
    'Content-Security-Policy': "frame-ancestors 'none'", 'X-Frame-Options': 'DENY' }),
  beforeLoad: async ({ location }) => {
    const params = new URLSearchParams(location.searchStr)
    if (!params.size) return { request: '', invalid: false }
    try {
      if (new Set(params.keys()).size !== params.size) throw new Error()
      const existing = params.get('request')
      if (existing) return { request: existing, invalid: params.size !== 1 }
      const param = (name: string) => params.get(name) ?? ''
      const { request } = await prepareRequest({ data: {
        client_id: param('client_id'), redirect_uri: param('redirect_uri'),
        response_type: param('response_type'), state: param('state'), scope: param('scope'),
        code_challenge: param('code_challenge'), code_challenge_method: param('code_challenge_method'),
      } })
      return { request, invalid: false }
    } catch {
      return { request: '', invalid: true }
    }
  },
  component: Authorize,
})
function Authorize() {
  const { session, isReady } = useStoredSession()
  const token = session?.token
  const [consent, setConsent] = useState<Awaited<ReturnType<typeof readConsent>>>()
  const { request, invalid } = Route.useRouteContext()
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    setConsent(undefined)
    setFailed(false)
    setBusy(false)
    if (!isReady || !token || !request || invalid) return
    let active = true
    readConsent({ data: { token, request } }).then(data => {
      if (active) setConsent(data)
    }).catch(() => { if (active) setFailed(true) })
    return () => { active = false }
  }, [token, isReady, request, invalid])
  async function decide(decision: 'approve' | 'deny') {
    if (!token || !consent || busy) return
    setBusy(true)
    try {
      const result = await decideConsent({ data: { token, ticket: consent.ticket, pds_token: decision === 'approve' && consent.scope.split(' ').includes('posts:write') ? session?.pds.access_jwt : undefined, decision } })
      location.assign(result.redirect_uri)
    } catch { setFailed(true) }
  }
  return (
    <div className="page narrow-page account-entry-page oauth-page">
      <header className="page-intro">
        <h1>使用 xjdao 登录</h1>
      </header>
      <section className="login-card oauth-card" aria-label="应用授权">
        <div className="login-icon" aria-hidden="true"><LockKeyhole size={26} /></div>
        {invalid || failed ? <>
          <h2>授权请求无效或已过期</h2>
          <p role="alert">请回到发起登录的应用，重新点击「使用 xjdao 登录」。</p>
          <a className="oauth-secondary" href="/">返回 xjdao 首页</a>
        </> : !request ? <>
          <h2>从应用发起登录</h2>
          <p>在要登录的应用中选择「使用 xjdao 登录」，然后在这里确认应用可以读取哪些资料。</p>
          <a className="oauth-primary" href={demoOrigin}>前往 Point Demo 体验 <ArrowRight size={18} /></a>
        </> : request && isReady && !session ? <>
          <h2>请先登录 xjdao</h2>
          <p>登录后可以查看应用名称、所需资料并决定是否授权。</p>
          <LoginLink className="oauth-primary" returnTo={'/oauth/authorize?request=' + encodeURIComponent(request)}>登录 xjdao 后继续 <ArrowRight size={18} /></LoginLink>
        </> : consent ? <>
          <div><h2>{consent.client_name}</h2><p>申请使用你的 xjdao 账号登录</p></div>
          <div className="oauth-account"><UserRound size={20} aria-hidden="true" /><div><small>当前账号</small><strong>{consent.handle}</strong></div></div>
          <div className="oauth-access"><Fingerprint size={20} aria-hidden="true" /><div><strong>允许应用读取</strong><ul><li>稳定的账号标识</li>{consent.scope.split(' ').includes('profile') && <li>账号 handle</li>}</ul></div></div>
          {consent.scope.split(' ').includes('posts:write') && <div className="oauth-account"><div><strong>发布公开帖子</strong><p>允许此应用以你的账号直接发布文字和文章链接。</p></div></div>}
          <div className="oauth-actions">
            <button className="oauth-primary" disabled={busy} onClick={() => decide('approve')}>同意并返回 <ArrowRight size={18} /></button>
            <button className="oauth-secondary" disabled={busy} onClick={() => decide('deny')}>拒绝</button>
          </div>
        </> : <p className="oauth-loading" role="status">正在读取授权请求…</p>}
      </section>
    </div>
  )
}
