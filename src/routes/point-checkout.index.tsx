import { demoOrigin, livePackets } from '~/features/points/demo-origin'
import { createFileRoute } from '@tanstack/react-router'
import { ReceiptText } from 'lucide-react'
import { CheckoutCard } from '~/features/points/CheckoutCard'

export const Route = createFileRoute('/point-checkout/')({
  component: () => <CheckoutCard><div className="rice-checkout-empty">
    <ReceiptText size={36} aria-hidden="true" /><h1 id="point-checkout-heading">尚未选择订单</h1>
    <p>请从商户应用打开付款链接，查看订单并确认付款。</p>
    <a className="rice-checkout-primary" href={demoOrigin}>{livePackets ? '前往打卡红包' : '前往积分 Demo 商店'}</a>
  </div></CheckoutCard>,
})
