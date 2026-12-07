import { createFileRoute } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'
import { LoginLink } from '~/features/session/LoginLink'
import { useStoredSession } from '~/features/session/session'
import { confirmPointCheckout, getPointCheckout, type CheckoutDetails } from '~/features/points/checkout'
import { ArrowLeft, Check, CircleAlert, Clock3, ReceiptText, Store, Wallet, Wheat } from 'lucide-react'
import { CheckoutCard } from '~/features/points/CheckoutCard'
const paymentErrors: Record<string, string> = {
  insufficient_balance: '可用积分不足，无法支付此订单。',
  wallet_not_found: '当前账号还没有该积分的钱包。',
  self_payment: '收款账号不能支付自己的订单。',
  order_expired: '订单已过期，请返回应用重新下单。',
  app_disabled: '收款应用已停用。',
  order_closed: '订单已关闭，请返回应用重新下单。',
}

export const Route = createFileRoute('/point-checkout/$checkoutToken')({
  component: PointCheckout,
})

function PointCheckout() {
  const { checkoutToken } = Route.useParams()
  const { session, isReady } = useStoredSession()

  if (!session) return <CheckoutCard><div className="rice-checkout-empty">
    <Wallet size={36} aria-hidden="true" /><h1 id="point-checkout-heading">确认积分付款</h1>
    {isReady ? <><p>登录后可核对收款方、金额和可用余额。</p><LoginLink className="rice-checkout-primary">登录后确认付款</LoginLink></> : <p role="status">正在读取登录状态…</p>}
  </div></CheckoutCard>
  return <CheckoutForm key={JSON.stringify([checkoutToken, session.token])} checkoutToken={checkoutToken} token={session.token} />
}

function CheckoutForm({ checkoutToken, token }: { checkoutToken: string; token: string }) {
  const [order, setOrder] = useState<CheckoutDetails>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submitting = useRef(false)

  useEffect(() => {
    let active = true
    void getPointCheckout({ data: { token, checkoutToken } }).then(
      (details) => { if (active) setOrder(details) },
      () => { if (active) setError('无法读取订单，请检查链接后重试。') },
    )
    return () => { active = false }
  }, [checkoutToken, token])

  const shortfall = order?.payer_available !== undefined && /^\d+$/.test(order.payer_available) && /^\d+$/.test(order.amount)
    ? BigInt(order.amount) - BigInt(order.payer_available)
    : null
  const canPay = order?.status === 'pending' && shortfall !== null && shortfall <= 0n

  async function confirm() {
    if (submitting.current || !order || !canPay) return
    submitting.current = true
    setBusy(true)
    setError('')
    let code = ''
    try {
      const result = await confirmPointCheckout({ data: { token, checkoutToken } })
      if (result.ok) {
        setOrder({ ...order, ...result.order })
        submitting.current = false
        setBusy(false)
        return
      }
      code = result.code
    } catch {
      // A network failure can occur after the ledger has committed.
    }
    try {
      const current = await getPointCheckout({ data: { token, checkoutToken } }).catch(() => undefined)
      if (current) setOrder(current)
      if (current?.status !== 'succeeded') {
        setError(paymentErrors[code] ?? '暂未确认付款成功，请核对订单状态后重试。')
      }
    } finally {
      submitting.current = false
      setBusy(false)
    }
  }

  if (!order) return <CheckoutCard><div className="rice-checkout-empty">
    {error ? <CircleAlert size={36} /> : <ReceiptText size={36} />}
    <h1 id="point-checkout-heading">{error ? '无法读取订单' : '正在读取订单…'}</h1>
    {error && <><p role="alert">请检查商户付款链接，或重新打开订单。</p>
      <button className="rice-checkout-primary" onClick={() => window.location.reload()}>重新读取</button></>}
  </div></CheckoutCard>

  const pending = order.status === 'pending'
  const paid = order.status === 'succeeded'
  const label = paid ? '付款成功' : pending ? '确认积分付款' : order.status === 'expired' ? '订单已过期' : order.status === 'canceled' ? '订单已取消' : '订单状态待确认'
  const unit = order.point_name || order.point_code
  const payee = /^(.*) \((@[^()\s]+)\)$/u.exec(order.payee_name)
  const Mark = paid ? Check : pending ? Wheat : Clock3
  return <CheckoutCard>
    <div className={'rice-checkout-total' + (pending || paid ? '' : ' closed')}>
      <span className="rice-checkout-mark"><Mark size={25} aria-hidden="true" /></span>
      <h1 id="point-checkout-heading" role="status">{label}</h1>
      <div className="rice-checkout-amount">{order.amount} <small>{unit}</small></div>
    </div>
    <div className="rice-checkout-body">
      <dl className="rice-checkout-details">
        <div><dt><ReceiptText />应用</dt><dd>{order.app_name}</dd></div>
        <div><dt><Store />收款方</dt><dd>{payee ? <>{payee[1]}<span className="rice-checkout-handle">{payee[2]}</span></> : order.payee_name}</dd></div>
        <div><dt><Wallet />我的可用余额</dt>
          <dd><span data-testid="checkout-available">{order.payer_available ?? '暂未获取'}</span> {order.payer_available !== undefined && unit}</dd></div>
      </dl>
      {paid && order.public_sync && <p className="rice-checkout-note">{{current: '公开记录已同步。', pending: '公开记录同步中，付款结果已确认。', paused: '公开同步已暂停，付款结果已确认。', not_enabled: '尚未启用公开同步，付款结果已确认。'}[order.public_sync]}</p>}
      {pending && !canPay && <p className="rice-checkout-error" id="checkout-balance-help" role="status">
        {shortfall === null ? '暂时无法获取余额，请刷新后再试。' : `余额不足，还差 ${shortfall} ${unit}。`}
      </p>}
      {error && <p className="rice-checkout-error" role="alert">{error}</p>}
      <div className="rice-checkout-actions">
        {pending && <button className="rice-checkout-primary" disabled={busy || !canPay} aria-describedby={!canPay ? 'checkout-balance-help' : undefined} onClick={() => void confirm()}>{busy ? '正在确认…' : '确认付款'}</button>}
        <a className={pending ? 'rice-checkout-back' : 'rice-checkout-primary'} href={order.return_url} rel="noreferrer">
          <ArrowLeft size={16} aria-hidden="true" />返回应用</a>
      </div>
    </div>
  </CheckoutCard>
}
