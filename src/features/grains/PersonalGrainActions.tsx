import { Button } from '@astryxdesign/core/Button'
import { TextInput } from '@astryxdesign/core/TextInput'
import { IconButton } from '@astryxdesign/core/IconButton'
import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useMatch, useNavigate } from '@tanstack/react-router'
import { ReceiveGrainCard } from './ReceiveGrainCard'
import { QrCode, ScanLine, Send } from 'lucide-react'
import { DetailDialog } from '~/components/DetailDialog'
import { Avatar } from '~/components/Avatar'
import { UserIdentity } from '~/components/UserIdentity'
import { integerInputError } from '~/lib/integer-input'
import type { RicePublicUser, RiceSession } from '~/lib/models'
import { readStoredSession, useStoredSession } from '../session/session'
import { getSocialConnections } from '../social/api'
import { LoginLink } from '../session/LoginLink'
import { findTransferRecipients, getWalletBalance, sendPersonalGrains, type PersonalTransfer, type TransferRecipients } from './api'
import { GrainScannerPage } from './GrainScannerPage'
import { errorMessage, requestIdFor, sendErrorMessage } from '~/lib/util'

export function grainReceiveLink(origin: string, did: string) {
  return `${origin}/profile/${encodeURIComponent(did)}?send=1`
}

/** 稻米账户上那两个按钮。带 nodeId 时是节点账户(发放给伙伴 / 收稻米),不带就是自己的。 */
export function PersonalGrainActions({ to, nodeId }: { to?: string; nodeId?: string }) {
  const { session } = useStoredSession()
  if (!session) return null
  if (nodeId) {
    const node = `/nodes/${encodeURIComponent(nodeId)}/grains`
    return <div className="personal-grain-actions">
      <Button label="发放稻米" variant="ghost" href={`${node}/send`}>
        <span className="grain-action-content"><span className="grain-action-icon"><Send size={22} aria-hidden="true" /></span><span>发放稻米</span></span>
      </Button>
      <Button label="接收稻米" variant="ghost" href={`${node}/receive`}>
        <span className="grain-action-content"><span className="grain-action-icon"><QrCode size={22} aria-hidden="true" /></span><span>接收稻米</span></span>
      </Button>
    </div>
  }
  const own = !to || to === session.pds.did
  return <div className="personal-grain-actions">
      <Button label="送稻米" variant="ghost" href={`/me/grains/send${own ? '' : `?to=${encodeURIComponent(to)}`}`}>
        <span className="grain-action-content"><span className="grain-action-icon"><ScanLine size={22} aria-hidden="true" /></span><span>送稻米</span></span>
      </Button>
      {own && <Button label="接收稻米" variant="ghost" href="/me/grains/receive">
        <span className="grain-action-content"><span className="grain-action-icon"><QrCode size={22} aria-hidden="true" /></span><span>接收稻米</span></span>
      </Button>}
    </div>
}

export function ReceiveGrainPage() {
  const { session } = useStoredSession()
  if (!session) return <LoginLink className="primary-link">登录后接收稻米</LoginLink>
  const link = grainReceiveLink(typeof window === 'undefined' ? '' : window.location.origin, session.pds.did)
  return <ReceiveGrainCard link={link} title="收稻米码" instructions="请对方扫描收稻米码，核对一下账号后送稻米。">
    <Avatar name={session.user.nickname || session.user.handle} src={session.user.avatar?.url} />
    <strong>{session.user.nickname || session.user.handle}</strong>
    <span className="muted">@{session.user.handle}</span>
  </ReceiveGrainCard>
}

/** 不带 nodeId 是个人送稻米;带上就是节点管理员从节点账户发放 */
export function SendGrainPage({ to, nodeId }: { to?: string; nodeId?: string }) {
  const { session } = useStoredSession()
  if (!session && to && !nodeId) {
    return <Navigate to="/login" search={{ returnTo: `/me/grains/send?to=${encodeURIComponent(to)}` }} replace />
  }
  if (!session) return <LoginLink className="primary-link">登录后送稻米</LoginLink>
  return <SendGrainForm key={JSON.stringify([session.token, to])} session={session} to={to} nodeId={nodeId} />
}

function FollowedRecipientPicker({ session, disabled, onSelect }: { session: RiceSession; disabled: boolean; onSelect: (did: string) => void }) {
  const [profiles, setProfiles] = useState<Awaited<ReturnType<typeof getSocialConnections>>['profiles']>([])
  const [cursor, setCursor] = useState<string>()
  const [loaded, setLoaded] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const pending = useRef(false)

  const load = async () => {
    if (pending.current) return
    pending.current = true
    setBusy(true)
    setError('')
    try {
      const page = await getSocialConnections({ data: {
        actor: session.pds.did, kind: 'following', accessJwt: session.pds.access_jwt, cursor,
      } })
      setProfiles((previous) => [...new Map([...previous, ...page.profiles].map((profile) => [profile.did, profile])).values()])
      setCursor(page.cursor)
      setLoaded(true)
    } catch {
      setError('关注列表加载失败，请重试。')
    } finally {
      pending.current = false
      setBusy(false)
    }
  }

  return <div className="form-stack">
    <label className="native-field">从我关注的人中选择
      <select value="" disabled={disabled || !profiles.length} onChange={(event) => {
        if (event.target.value) onSelect(event.target.value)
      }}>
        <option value="">{busy ? '正在加载关注列表…' : loaded && !profiles.length ? '没有可选的关注对象' : '选择关注对象'}</option>
        {profiles.map((profile) => <option key={profile.did} value={profile.did}>
          {profile.displayName ? `${profile.displayName}（@${profile.handle}）` : `@${profile.handle}`}
        </option>)}
      </select>
    </label>
    {error && <p className="inline-error" role="alert">{error}</p>}
    {(!loaded || cursor) && <Button label={error ? '重试加载关注列表' : loaded ? '加载更多关注对象' : '加载关注列表'} variant="secondary" isLoading={busy} isDisabled={disabled || busy} clickAction={load} />}
  </div>
}

function SendGrainForm({ session, to, nodeId }: { session: RiceSession; to?: string; nodeId?: string }) {
  const navigate = useNavigate()
  // 个人和节点共用这一页。扫码是子路由，组件不换，填过的数量和留言还在。
  const personalScan = Boolean(useMatch({ from: '/me/grains_/send/scan', shouldThrow: false }))
  const nodeScan = Boolean(useMatch({ from: '/nodes_/$nodeId/grains_/send/scan', shouldThrow: false }))
  const scanning = nodeId ? nodeScan : personalScan
  const [identifier, setIdentifier] = useState(to ?? '')
  const [amount, setAmount] = useState('')
  const [memo, setMemo] = useState('')
  const [recipient, setRecipient] = useState<RicePublicUser | null>(null)
  const [added, setAdded] = useState<RicePublicUser[]>([])
  const [sent, setSent] = useState(0)
  const [started, setStarted] = useState(false)
  const token = session.token
  const [balance, setBalance] = useState<number | null>(null)
  useEffect(() => {
    let active = true
    void getWalletBalance({ data: { token, nodeId } }).then((wallet) => { if (active) setBalance(wallet.balance) }).catch(() => undefined)
    return () => { active = false }
  }, [token, nodeId])
  const targets = recipient ? [...added, recipient] : added
  const total = targets.length * Number(amount)
  const summary = targets.length + ' 人，每人 ' + amount + ' 稻米，共 ' + total + ' 稻米'
  const invalidRecipient = (user: RicePublicUser) => {
    if (!nodeId && (user.id === session.user.id || user.did === session.pds.did)) return '不能送给自己。'
    if (added.some(item => item.id === user.id)) return '已添加这位伙伴，请勿重复添加。'
  }
  const [candidates, setCandidates] = useState<RicePublicUser[]>([])
  const [confirming, setConfirming] = useState(false)
  const [receipt, setReceipt] = useState<PersonalTransfer | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const pending = useRef(false)
  // 重试标识跟着送出的内容走:内容不变就复用,超时后再点确认也只会扣一次
  const requestIds = useRef(new Map<string, string>())
  const lookupVersion = useRef(0)
  const autoChecked = useRef('')
  const pendingLookup = useRef<{ identifier: string; request: Promise<TransferRecipients> } | null>(null)
  const mounted = useRef(true)
  useEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])
  const current = () => mounted.current && readStoredSession()?.token === session.token
  const amountError = amount ? integerInputError(amount, '稻米数量', 1) : null
  const changeIdentifier = (value: string) => {
    lookupVersion.current++
    autoChecked.current = ''
    setIdentifier(value); setRecipient(null); setCandidates([]); setError('')
  }
  // 点选候选人:输入框换成他的 handle,失焦时不再重查
  const pick = (user: RicePublicUser) => {
    lookupVersion.current++
    const invalid = invalidRecipient(user)
    if (invalid) { setError(invalid); return }
    autoChecked.current = user.handle
    setIdentifier(user.handle); setRecipient(user); setCandidates([]); setError('')
  }
  const lookup = async (value: string): Promise<RicePublicUser | null> => {
    const query = value.trim()
    if (!query || !current()) return null
    if (recipient && query === identifier.trim()) return recipient
    const version = lookupVersion.current
    const request = pendingLookup.current?.identifier === query
      ? pendingLookup.current.request
      : findTransferRecipients({ data: { token: session.token, identifier: query } })
    pendingLookup.current = { identifier: query, request }
    setError('')
    try {
      const { exact, users } = await request
      if (!current() || version !== lookupVersion.current) return null
      if (!users.length) throw new Error('没找到这位伙伴，再核对一下账号。')
      if (!exact) { setRecipient(null); setCandidates(users); return null }
      const [user] = users
      const invalid = invalidRecipient(user)
      if (invalid) throw new Error(invalid)
      setRecipient(user)
      return user
    } catch (reason) {
      if (current() && version === lookupVersion.current) {
        setRecipient(null); setCandidates([])
        setError(errorMessage(reason, '没找到这位伙伴，再核对一下账号。'))
      }
      return null
    } finally {
      if (pendingLookup.current?.request === request) pendingLookup.current = null
    }
  }
  const autoCheck = (value: string) => {
    const query = value.trim()
    if (!query || autoChecked.current === query) return
    autoChecked.current = query
    void lookup(query)
  }
  useEffect(() => { if (to) autoCheck(to) }, [to])
  const openScan = () => {
    if (nodeId) void navigate({ to: '/nodes/$nodeId/grains/send/scan', params: { nodeId } })
    else void navigate({ to: '/me/grains/send/scan', search: {} })
  }
  const receiveCode = (value: string) => {
    changeIdentifier(value); autoCheck(value)
    if (nodeId) void navigate({ to: '/nodes/$nodeId/grains/send', params: { nodeId } })
    else void navigate({ to: '/me/grains/send', search: {} })
  }
  const cancelConfirmation = () => {
    if (pending.current) return
    setConfirming(false); setError('')
  }
  const addRecipient = async () => {
    if (!current() || pending.current || !identifier.trim()) return
    pending.current = true
    setBusy(true)
    try {
      const user = recipient ?? await lookup(identifier)
      if (user && current()) {
        setAdded([...added, user])
        changeIdentifier('')
      }
    } finally { pending.current = false; if (current()) setBusy(false) }
  }
  const run = async () => {
    if (!current() || pending.current || (!identifier.trim() && !added.length) || !amount || amountError) return
    pending.current = true; setBusy(true); setError('')
    try {
      if (!confirming && !started) {
        const user = identifier.trim() ? recipient ?? await lookup(identifier) : null
        if (!current() || (identifier.trim() && !user)) return
        const count = added.length + (user ? 1 : 0)
        const cost = count * Number(amount)
        if (!Number.isSafeInteger(cost)) { setError('总金额过大。'); return }
        if (count > 1) {
          const wallet = await getWalletBalance({ data: { token } })
          if (!current()) return
          setBalance(wallet.balance)
          if (wallet.balance < cost) { setError('余额不足，还差 ' + (cost - wallet.balance) + ' 稻米。'); return }
        }
        setConfirming(true)
        return
      }
      if (targets.length > 1) { setStarted(true); setConfirming(false) }
      for (let i = sent; i < targets.length && current(); i++) {
        const to = targets[i].id
        const clientRequestId = requestIdFor(requestIds.current, `${to}:${amount}:${memo.trim()}`)
        const result = await sendPersonalGrains({ data: { token, to, amount: Number(amount), memo, clientRequestId, nodeId } })
        if (!current()) return
        window.dispatchEvent(new Event('rice-changed'))
        setSent(i + 1)
        if (i === targets.length - 1) setReceipt(result)
      }
    } catch (reason) {
      if (current()) setError(confirming || started ? sendErrorMessage(reason, '送稻米失败。') : errorMessage(reason, '送稻米失败。'))
    } finally { pending.current = false; if (current()) setBusy(false) }
  }
  if (scanning) return <GrainScannerPage onRead={receiveCode}
    onNodeRead={nodeId ? undefined : (target) => {
      void navigate({ to: '/nodes/$nodeId/fund', params: { nodeId: target }, replace: true })
    }} />
  const list = <div className="grain-send-list">{targets.map((user, index) =>
    <div key={user.id}><Avatar name={user.nickname || user.handle} src={user.avatar?.url} />
      <span>{user.nickname || user.handle} · @{user.handle}</span>
      {started && <strong>{index < sent ? '已送出' : index === sent ? (busy ? '发送中' : '待核对') : '未发送'}</strong>}
    </div>)}</div>
  if (started) return <div className="page business-panel form-stack">
    <strong role="status">{receipt ? '已全部送出' : '已送出 ' + sent + ' / ' + targets.length + ' 笔'}</strong>
    <p>{summary}</p>{list}
    {error && <p className="inline-error" role="alert">{error} 请先核对记录，原页重试会跳过已成功的收款人。刷新或离开会丢失进度。</p>}
    {!busy && !receipt && <Button label="重试并继续" variant="primary" clickAction={run} />}
    {!busy && <Link to="/me/grains">查看稻米记录</Link>}
  </div>
  return <div className="page business-panel form-stack">
      {receipt ? <><strong role="status">{nodeId ? '已发放给 @' : '已送给 @'}{receipt.to.handle} {receipt.amount} 稻米</strong>{nodeId ? <Link to="/nodes/$nodeId/grains" params={{ nodeId }}>查看节点稻米记录</Link> : <Link to="/me/grains">查看稻米记录</Link>}<div className="form-actions"><Button label="完成" variant="primary" onClick={() => void (nodeId ? navigate({ to: '/nodes/$nodeId/grains', params: { nodeId } }) : navigate({ to: '/me/grains' }))} /></div></> : <>
        <p className="muted">{nodeId ? '节点' : '个人'}稻米 · 可用 <strong>{balance ?? '—'}</strong></p>
        {!!added.length && <div className="grain-send-list">
          <strong>已添加 {added.length} 人</strong>
          {added.map(user => <div key={user.id}>
            <Avatar name={user.nickname || user.handle} src={user.avatar?.url} />
            <span>{user.nickname || user.handle} · @{user.handle}</span>
            <button type="button" disabled={busy || confirming} aria-label={'移除 @' + user.handle}
              onClick={() => { setAdded(added.filter(item => item.id !== user.id)); setError(''); autoChecked.current = '' }}>移除</button>
          </div>)}
        </div>}
        <div className="grain-recipient-field">
          <TextInput label="送给谁" value={identifier} onChange={changeIdentifier} onBlur={() => autoCheck(identifier)} onKeyDown={(event) => { if (event.key === 'Enter' && !event.nativeEvent.isComposing) autoCheck(identifier) }} description="填写手机号、邮箱、用户名、昵称或 DID。" isDisabled={busy || confirming } width="100%" />
          <IconButton label="扫一扫" icon={<ScanLine size={22} />} variant="ghost" isDisabled={busy || confirming } onClick={openScan} />
        </div>
        {!nodeId && !confirming && <Button label="添加下一位收款人" variant="secondary" isDisabled={busy || !identifier.trim()} clickAction={addRecipient} />}
        {!confirming && <FollowedRecipientPicker key={session.pds.did} session={session} disabled={busy} onSelect={(did) => {
          changeIdentifier(did)
          autoCheck(did)
        }} />}
        {candidates.length > 0 && !confirming && <p className="muted">找到 {candidates.length} 位伙伴，点选要送的人：</p>}
        {candidates.length > 0 && !confirming && <div className="people-list grain-recipient-candidates" role="listbox" aria-label="选择送给谁">{candidates.map((user) => <button type="button" role="option" aria-selected={false} className="person-row search-person-row" key={user.id} disabled={busy} onClick={() => pick(user)}>
          <UserIdentity user={user} detail={<small>{user.did}</small>} />
        </button>)}</div>}
        {recipient && !confirming && <div role="status">送给：<strong>{recipient.nickname || recipient.handle}</strong>（@{recipient.handle}）</div>}
        {!confirming && error && <p className="inline-error" role="alert">{error}</p>}
        <TextInput label={added.length ? '每人送多少稻米' : '送多少稻米'} value={amount} onChange={setAmount} status={amountError ? { type: 'error', message: amountError } : undefined} isDisabled={busy || confirming } width="100%" />
        {targets.length > 1 && amount && !amountError && <strong>{summary}</strong>}
        <TextInput label="留言" value={memo} onChange={setMemo} isDisabled={busy || confirming } width="100%" isOptional />
        {!confirming && <div className="form-actions"><Button label="下一步" variant="primary" isLoading={busy} isDisabled={busy || (!identifier.trim() && !added.length) || !amount || !!amountError} clickAction={run} /></div>}
      </>}
    {confirming && targets.length > 0 && !receipt && <DetailDialog title="确认送稻米" className="post-dialog business-dialog compose-close-dialog grain-send-confirmation" onClose={cancelConfirmation}>
      <div className="business-panel form-stack">
        {targets.length > 1 ? <>
          <strong>{summary}</strong>{list}
          <p>将逐笔送出，遇到错误时暂停。发送期间请勿刷新或离开页面。</p>
        </> : <section><Avatar name={targets[0].nickname || targets[0].handle} src={targets[0].avatar?.url} /><strong>{targets[0].nickname || targets[0].handle}</strong><p>@{targets[0].handle}</p><p>{nodeId ? `确认从节点账户发放 ${amount} 稻米？` : `确认送出 ${amount} 稻米？`}</p></section>}
        {error && <p className="inline-error" role="alert">{error}</p>}
        <div className="form-actions">
          <Button label="返回修改" variant="secondary" isDisabled={busy} onClick={cancelConfirmation} />
          <Button label="确认送出" variant="primary" isLoading={busy} isDisabled={busy} clickAction={run} />
        </div>
      </div>
    </DetailDialog>}
  </div>
}
