import { createFileRoute } from '@tanstack/react-router'
import { useState, type FormEvent } from 'react'
import { LoginLink } from '~/features/session/LoginLink'
import { useStoredSession } from '~/features/session/session'
import { registerClient } from '~/features/oauth/provider'

export const Route = createFileRoute('/developer/oauth')({ component: DeveloperOAuth })

function DeveloperOAuth() {
  const { session, isReady } = useStoredSession()
  return <main className="page narrow-page">
    <header className="page-intro"><h1>登记 OAuth 应用</h1></header>
    {session ? <Registration key={session.token} token={session.token} /> : isReady &&
      <LoginLink returnTo="/developer/oauth">登录 xjdao 后登记</LoginLink>}
  </main>
}

function Registration({ token }: { token: string }) {
  const [result, setResult] = useState<Awaited<ReturnType<typeof registerClient>>>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const data = new FormData(event.currentTarget)
    const scopes: ('identity' | 'profile' | 'posts:write')[] = ['identity']
    if (data.has('profile')) scopes.push('profile')
    if (data.has('publish')) scopes.push('posts:write')
    setBusy(true)
    setError('')
    try {
      setResult(await registerClient({ data: { token, scopes, name: String(data.get('name')).trim(),
        redirect_uri: String(data.get('redirect')).trim() } }))
    } catch {
      setError('登记失败，请检查应用名称、HTTPS 回调地址和登录状态。')
    } finally { setBusy(false) }
  }
  if (result) return <section className="login-card"><h2>应用已登记</h2>
    <p>请立即将凭证保存到应用服务端。离开页面后无法再次查看密钥。</p>
    <label>Client ID<input readOnly value={result.client_id} /></label>
    <label>Client secret<input readOnly value={result.client_secret} /></label>
    <button type="button" onClick={() => setResult(undefined)}>已保存，关闭凭证</button>
  </section>
  return <form className="login-card" onSubmit={submit}>
    <label>应用名称<input name="name" required maxLength={160} placeholder="用户授权时显示的名称" /></label>
    <label>HTTPS 回调地址<input name="redirect" type="url" required pattern="https://.+" maxLength={2048}
      placeholder="https://app.example/auth/xjdao/callback" /></label>
    <small>填写完整地址，不含查询参数或片段。</small>
    <fieldset><legend>可申请的用户权限</legend><p>识别账号（必选）</p>
      <label><input type="checkbox" name="profile" />读取公开资料</label>
      <label><input type="checkbox" name="publish" />代用户发布公开帖子</label>
    </fieldset>
    {error && <p role="alert">{error}</p>}
    <button disabled={busy}>{busy ? '正在登记…' : '登记并生成凭证'}</button>
  </form>
}
