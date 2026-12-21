import { prioritizeAccounts } from './account-priority'
import { useEffect, useRef, useState } from 'react'
import { useStoredSession } from '../session/session'
import { LoginLink } from '../session/LoginLink'
import { errorMessage } from '~/lib/util'
import { listAccounts, createAccount, renameAccount, setDefaultAccount, type PointAccount } from './accounts-api'

export function AccountsPage() {
  const { session, isReady } = useStoredSession()
  if (!isReady) return <p role="status">正在加载…</p>
  if (!session) return <LoginLink>登录后管理积分账户</LoginLink>
  return <AccountsContent key={session.token} token={session.token} />
}
function AccountsContent({ token }: { token: string }) {
  const [accounts, setAccounts] = useState<PointAccount[]>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [version, setVersion] = useState(0)
  const [pointId, setPointId] = useState('')
  const [name, setName] = useState('')
  const [purpose, setPurpose] = useState('business')
  const inFlight = useRef(false)
  useEffect(() => {
    let active = true
    setLoading(true)
    void listAccounts({ data: { token } }).then(rows => {
      if (!active) return
      setAccounts(prioritizeAccounts(rows))
      setPointId(current => rows.some(a => a.point_id === current) ? current : prioritizeAccounts(rows).find(a => a.point_status === 'active')?.point_id ?? '')
    }).catch(e => { if (active) setError(errorMessage(e, '无法加载账户')) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [token, version])
  async function run(action: () => Promise<unknown>) {
    if (inFlight.current) return
    inFlight.current = true; setBusy(true); setError('')
    try { await action(); setVersion(v => v + 1) }
    catch (e) { setError(errorMessage(e, '操作结果未确认，请刷新账户列表核对后再试。')) }
    finally { inFlight.current = false; setBusy(false) }
  }
  const points = [...new Map(accounts.filter(a => a.point_status === 'active').map(a => [a.point_id, a.code])).entries()]
  return <main className="page business-panel form-stack">
    <h1>积分账户管理</h1>
    <p>日常使用稻米默认个人账户。其他积分和钱包用于扩展场景，切换默认账户不会转移余额，也不会改变已注册应用的收款账户。</p>
    {error && <p role="alert">{error}</p>}
    <button disabled={busy || loading} onClick={() => setVersion(v => v + 1)}>刷新账户</button>
    <form className="form-stack" onSubmit={e => { e.preventDefault(); void run(async () => {
      await createAccount({ data: { token, pointId, name: name.trim(), purpose } }); setName('')
    }) }}>
      <h2>新建钱包</h2>
      <label>积分<select value={pointId} onChange={e => setPointId(e.target.value)} disabled={busy}>
        {points.map(([id, code]) => <option key={id} value={id}>{code}</option>)}
      </select></label>
      <label>用途<select value={purpose} onChange={e => setPurpose(e.target.value)} disabled={busy}>
        <option value="business">商家钱包</option><option value="personal">个人钱包</option>
      </select></label>
      <label>钱包名称<input required maxLength={80} value={name} onChange={e => setName(e.target.value)} disabled={busy} /></label>
      <button type="submit" disabled={busy || loading || !pointId || !name.trim()}>创建钱包</button>
      {!loading && !points.length && <p>当前还没有可管理的积分钱包。</p>}
    </form>
    {loading && <p role="status">正在加载账户…</p>}
    {accounts.map(account => <section key={account.id} className="business-panel form-stack">
      <h2>{account.name || (account.is_rice ? '我的稻米' : account.code)} {account.is_default && '· 默认'}</h2>
      <p>{account.code} · {account.purpose === 'business' ? '商家钱包' : '个人钱包'} · {account.status}</p>
      <p>可用 {account.available} · 冻结 {account.held}</p>
      <small>账户 ID：{account.id}</small>
      <form onSubmit={e => { e.preventDefault(); const form = new FormData(e.currentTarget)
        void run(() => renameAccount({ data: { token, accountId: account.id, name: String(form.get('name')).trim() } }))
      }}>
        <label>名称<input name="name" required maxLength={80} defaultValue={account.name || (account.is_rice ? '我的稻米' : account.code)} disabled={busy} /></label>
        <button type="submit" disabled={busy}>保存名称</button>
      </form>
      {!account.is_default && account.purpose === 'personal' && account.status === 'active' && <button disabled={busy}
        onClick={() => { void run(() => setDefaultAccount({ data: { token, pointId: account.point_id, accountId: account.id } })) }}>设为默认个人账户</button>}
    </section>)}
  </main>
}
