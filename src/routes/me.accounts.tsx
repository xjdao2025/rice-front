import { createFileRoute } from '@tanstack/react-router'
import { AccountsPage } from '~/features/points/AccountsPage'
export const Route = createFileRoute('/me/accounts')({ component: AccountsPage })
