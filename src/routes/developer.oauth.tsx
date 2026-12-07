import { createFileRoute } from '@tanstack/react-router'
import { useEffect, useState, type FormEvent } from 'react'
import { LoginLink } from '~/features/session/LoginLink'
import { useStoredSession } from '~/features/session/session'
import '~/styles/developer-oauth.css'
import { listClients, manageClient, registerClient, type DeveloperApp } from '~/features/oauth/provider'

export const Route = createFileRoute('/developer/oauth')({ component: DeveloperOAuth })

function DeveloperOAuth() {
  const { session, isReady } = useStoredSession()
  return <main className="page dev-oauth">
    <header className="page-intro"><h1>OAuth 应用管理</h1></header>
    {session ? <Management key={session.token} token={session.token} /> : isReady &&
      <LoginLink returnTo="/developer/oauth">登录 xjdao 后登记</LoginLink>}
  </main>
}

function Management({ token }: { token: string }) {
  const [apps, setApps] = useState<DeveloperApp[]>()
  const [selected, select] = useState<DeveloperApp | 'new'>()
  const [revision, reload] = useState(0)
  const [loadError, setLoadError] = useState(false)
  const [message, setMessage] = useState('')
  useEffect(() => {
    let active = true
    setLoadError(false)
    listClients({data: {token}}).then(({apps}) => { if (active) setApps(apps) })
      .catch(() => { if (active) setLoadError(true) })
    return () => { active = false }
  }, [token, revision])
  if (selected) return <Registration token={token} app={selected === 'new' ? undefined : selected}
    close={(notice) => { setApps(undefined); select(undefined); setMessage(notice); reload(n => n + 1) }} />
  return <section className="dev-panel"><header><h2>我的应用</h2>
    <button onClick={() => select('new')}>登记应用</button></header>
    {message && <p role="status">{message}</p>}
    {loadError ? <p role="alert">应用列表加载失败。<button onClick={() => reload(n => n+1)}>重试</button></p> :
      !apps ? <p>正在读取应用…</p> : !apps.length ? <p>还没有应用。登记后即可获得登录凭证。</p> :
      apps.map(app => <article key={app.id}><div><strong>{app.name}</strong>
        <span className="dev-state">{app.active ? '使用中' : '已停用'}</span>
        <small>{app.redirect_uri}</small><small>Client ID · {app.id}</small></div>
        {app.active && <button className="secondary" aria-label={'管理 ' + app.name} onClick={() => select(app)}>管理</button>}</article>)}
  </section>
}

function Registration({ token, app, close }: { token: string; app?: DeveloperApp; close: (message: string) => void }) {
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
      if (app) {
        await manageClient({data: {token, id: app.id, action: 'update', scopes, redirect_uri: String(data.get('redirect')).trim()}})
        close('应用设置已保存。')
        return
      }
      setResult(await registerClient({ data: { token, scopes, name: String(data.get('name')).trim(),
        redirect_uri: String(data.get('redirect')).trim() } }))
    } catch {
      setError('保存失败，请检查应用名称、HTTPS 回调地址和登录状态。')
    } finally { setBusy(false) }
  }
  async function change(action: 'disable' | 'rotate') {
    if (!app || busy || !window.confirm(action === 'disable'
      ? '停用后，应用将无法登录或使用已发出的令牌。确认停用？' : '旧密钥将立即失效。确认轮换密钥？')) return
    setBusy(true)
    setError('')
    try {
      const data = await manageClient({data: {token, id: app.id, action}})
      if (action === 'disable') close('应用已停用。')
      else if (data.client_id && data.client_secret) setResult({client_id: data.client_id, client_secret: data.client_secret})
    } catch { setError('操作失败，请返回列表检查当前状态。') }
    finally { setBusy(false) }
  }
  if (result) return <section className="dev-panel dev-form"><h2>{app ? '密钥已轮换' : '应用已登记'}</h2>
    <p>请立即将凭证保存到应用服务端。离开页面后无法再次查看密钥。</p>
    <label>Client ID<input readOnly value={result.client_id} /></label>
    <label>Client secret<input readOnly value={result.client_secret} /></label>
    <button type="button" onClick={() => close('凭证已关闭。')}>已保存，关闭凭证</button>
  </section>
  return <form className="dev-panel dev-form" onSubmit={submit}>
    <header><h2>{app ? app.name : '登记应用'}</h2><button type="button" className="secondary" disabled={busy} onClick={() => close('')}>返回列表</button></header>
    <label>应用名称<input defaultValue={app?.name} readOnly={!!app} name="name" required maxLength={160} placeholder="用户授权时显示的名称" /></label>
    <label>HTTPS 回调地址<input defaultValue={app?.redirect_uri} name="redirect" type="url" required pattern="https://.+" maxLength={2048}
      placeholder="https://app.example/auth/xjdao/callback" /></label>
    <small>填写完整地址，不含查询参数或片段。</small>
    <fieldset><legend>可申请的用户权限</legend><p>识别账号（必选）</p>
      <label><input type="checkbox" defaultChecked={app?.scopes.includes("profile")} name="profile" />读取公开资料</label>
      <label><input type="checkbox" defaultChecked={app?.scopes.includes("posts:write")} name="publish" />代用户发布公开帖子</label>
    </fieldset>
    {error && <p role="alert">{error}</p>}
    <button disabled={busy}>{busy ? '正在处理…' : app ? '保存设置' : '登记并生成凭证'}</button>
    {app && <footer><button type="button" className="secondary" disabled={busy} onClick={() => change('rotate')}>轮换密钥</button>
      <button type="button" className="danger" disabled={busy} onClick={() => change('disable')}>停用应用</button></footer>}
  </form>
}
