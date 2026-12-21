import { faucetUrl } from '~/features/points/demo-origin'
import { createFileRoute, redirect } from '@tanstack/react-router'

export const Route = createFileRoute('/demo-faucet')({
  beforeLoad() {
    throw redirect({ href: faucetUrl, reloadDocument: true })
  },
})
