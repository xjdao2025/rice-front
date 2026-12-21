import { createFileRoute, redirect } from '@tanstack/react-router'

export const Route = createFileRoute('/demo-faucet')({
  beforeLoad() {
    throw redirect({ href: 'https://point-demo.xjdao.net/faucet', reloadDocument: true })
  },
})
