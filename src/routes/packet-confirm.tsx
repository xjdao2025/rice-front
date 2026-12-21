import { demoOrigin, livePackets } from '~/features/points/demo-origin'
import { createFileRoute } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { LoginLink } from '~/features/session/LoginLink'
import { useStoredSession } from '~/features/session/session'
import { fundPacket, previewPacket, type Packet } from '~/features/points/packet'

export const Route = createFileRoute('/packet-confirm')({
  validateSearch: (s: Record<string,unknown>) => ({ ticket:String(s.ticket || '') }),
  component: Confirm,
})
const home = demoOrigin + '/packets'
const time = (n:number) => new Date(n*1000).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai'})
function Confirm() {
  const {ticket}=Route.useSearch()
  const {session,isReady}=useStoredSession()
  const token=session?.token
  const [preview,setPreview]=useState<{packet:Packet;balance:number;ticket:string;token:string}>()
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  useEffect(()=>{
    let active=true
    setError('')
    if(token) previewPacket({data:{ticket,token}}).then(v=>{if(active)setPreview({...v,ticket,token})})
      .catch(()=>{if(active)setError('请确认使用创建红包的账号，并从 Point Demo 重新打开。')})
    return ()=>{active=false}
  },[ticket,token])
  const v=preview && preview.ticket===ticket && preview.token===token ? preview : null
  const p=v?.packet
  async function submit(){
    if(!token || busy || !v || v.balance<v.packet.total)return
    setBusy(true)
    try {const id=await fundPacket({data:{ticket,token}});location.replace(home+'/'+id)}
    catch { setError('未确认拨款结果。请返回红包页核对状态，避免重复创建。');setBusy(false) }
  }
  return <main className="page" style={{maxWidth:460,margin:'30px auto',padding:24,lineHeight:1.65}}>
    <a href={p?home+'/'+p.id:home}>← 返回 Point Demo</a>
    <h1>确认红包拨款</h1>
    {livePackets && <strong>生产站 · 确认后会扣除真实稻米</strong>}
    {isReady && !session ? <LoginLink>登录 xjdao 继续</LoginLink> : !v || !p ? !error && '正在核对红包…' :
      <section style={{background:'white',padding:22,borderRadius:22}}>
        <strong>{p.title}</strong>
        <div style={{fontSize:36,color:'#a13926',fontWeight:700}}>{p.total} 稻米</div>
        <p>每人 {p.each} 稻米 · 共 {p.total/p.each} 份</p>
        <p>北京时间<br/>{time(p.start)} 至 {time(p.end)}</p>
        <p>付款账号 @{session?.user.handle}<br/>可用余额 {v.balance} 稻米</p>
        <p>确认后立即扣款。Point Demo 可在有效期内支配这笔预算。关闭或到期后，余款退回原钱包。</p>
        {v.balance<p.total && <p role="alert">还差 {p.total-v.balance} 稻米</p>}
        <button className="primary-link" disabled={busy || v.balance<p.total || !!error} onClick={submit}>{busy?'拨款中…':'确认拨入 '+p.total+' 稻米'}</button>
      </section>}
    {error && <p role="alert">{error}</p>}
  </main>
}
