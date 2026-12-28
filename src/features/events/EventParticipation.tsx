import { lazy, Suspense, useEffect, useState } from 'react'
import { Button } from '@astryxdesign/core/Button'
import { copyText } from '~/lib/clipboard'
import { formatTimestamp } from '~/lib/format'
import { LoginLink } from '../session/LoginLink'
import { checkInEvent, getEvent, type RiceEvent } from './api'
import { meetingLink, readCheckin } from './participation'

const QRCode = lazy(() => import('react-qr-code'))
const Scanner = lazy(() => import('../grains/GrainScannerPage').then(m => ({ default: m.GrainScannerPage })))

type Props = { event: RiceEvent; token?: string; now: number; onChange: (event: RiceEvent) => void }

function HostCode({ event, token, onChange }: Props) {
  const [code, setCode] = useState('')
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let active = true
    async function refresh() {
      try {
        const detail = await getEvent({ data: { id: event.id, token } })
        if (!active) return
        onChange(detail)
        setCode(detail.checkin_code || '')
        setFailed(!detail.checkin_code)
      } catch {
        if (active) { setCode(''); setFailed(true) }
      }
    }
    void refresh()
    const timer = window.setInterval(refresh, 300000)
    return () => { active = false; window.clearInterval(timer) }
  }, [event.id, token, onChange])
  if (failed) return <p role="alert">签到码暂不可用，请重新打开。</p>
  return <div>
    {code && <div style={{ padding: 16, background: 'white', width: 'fit-content', margin: 'auto' }}>
      <Suspense fallback="生成签到码…"><QRCode size={208} value={window.location.origin + '/events/' + event.id + '#checkin=' + code} /></Suspense>
    </div>}
    <p>{code ? '请已通过报名的参与者扫码。每 5 分钟刷新，单码有效 10 分钟，活动结束即失效。' : '正在获取签到码…'}</p>
  </div>
}

export function EventParticipation(props: Props) {
  const { event, token, now, onChange } = props
  const [show, setShow] = useState(false)
  const [scan, setScan] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [copy, setCopy] = useState('')
  const [code, setCode] = useState('')
  useEffect(() => {
    function read() {
      if (!window.location.hash.startsWith('#checkin=')) return
      try { setCode(readCheckin(window.location.href, window.location.origin, event.id)) }
      catch { setMessage('签到链接无效，请重新扫码。') }
    }
    read()
    window.addEventListener('hashchange', read)
    return () => window.removeEventListener('hashchange', read)
  }, [event.id])
  const mine = event.my_application
  const open = ['open', 'in_progress'].includes(event.status) && now < Date.parse(event.ends_at)
  const active = open && now >= Date.parse(event.starts_at)
  const url = meetingLink(event.meeting_url || '')
  async function confirm() {
    if (!token || busy) return
    setBusy(true)
    try {
      onChange(await checkInEvent({ data: { id: event.id, token, code } }))
      setMessage('')
    } catch { setMessage('签到失败，请确认报名状态并重新扫描最新签到码。'); setCode('') }
    finally { setBusy(false) }
  }
  return <section className="business-section form-stack">
    <h2>{event.auto_approve ? '免审核报名' : '报名需审核'}</h2>
    {url && (event.can_manage || open) ? <>
      <a className="primary-link" href={url} target="_blank" rel="noopener noreferrer">加入{new URL(url).hostname === 'meeting.tencent.com' ? '腾讯会议' : '线上会议 · ' + new URL(url).hostname}</a>
      <Button label="复制参会链接" variant="secondary" onClick={async () => setCopy(await copyText(url) ? '已复制' : '请长按上方链接复制')} />
      {copy && <p role="status">{copy}</p>}
    </> : event.has_meeting && open && <p>{event.auto_approve ? '报名成功' : '报名审核通过'}后可查看线上参会链接。</p>}
    {event.can_manage && <p>已签到 {event.applications.filter(a => a.checked_in_at).length} 人</p>}
    {event.can_manage && active && <>
      <Button label={show ? '收起签到码' : '出示签到码'} onClick={() => setShow(!show)} />
      {show && <HostCode {...props} />}
    </>}
    {mine?.checked_in_at ? <p role="status">已签到 · {formatTimestamp(mine.checked_in_at)}</p>
      : !active ? code && <p>当前不在签到时间内。</p>
      : !token ? code && <LoginLink className="primary-link" returnTo={'/events/' + event.id + '#checkin=' + code}>登录后签到</LoginLink>
      : mine?.status !== 'approved' ? code && <p>仅本期报名通过的账号可以签到。</p>
      : code ? <Button label="确认签到" variant="primary" isDisabled={busy} onClick={confirm} />
      : <>
        <Button label={scan ? '取消扫码' : '扫码签到'} onClick={() => { setMessage(''); setScan(!scan) }} />
        {scan && <Suspense fallback="加载扫码器…"><Scanner checkin parseCode={(value, origin) => readCheckin(value, origin, event.id)} onRead={value => { setScan(false); setCode(value) }} /></Suspense>}
      </>}
    {message && <p role="alert">{message}</p>}
  </section>
}
