import type { ReactNode } from 'react'
import { Wheat } from 'lucide-react'
import '~/styles/checkout.css'

export function CheckoutCard({ children }: { children: ReactNode }) {
  return <section className="rice-checkout" aria-labelledby="point-checkout-heading">
    <header className="rice-checkout-brand"><Wheat size={20} aria-hidden="true" />乡建 DAO <span>积分收银台</span></header>
    {children}
  </section>
}
