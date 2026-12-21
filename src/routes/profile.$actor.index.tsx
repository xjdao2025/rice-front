import { createFileRoute, redirect } from '@tanstack/react-router'

import { UserProfilePage } from '~/features/social/UserProfilePage'

export const Route = createFileRoute('/profile/$actor/')({
  validateSearch: (search: Record<string, unknown>): { send?: '1' } => search.send === '1' || search.send === 1 ? { send: '1' } : {},
  beforeLoad: ({ params, search }) => {
    // Current receive codes already carry the DID. No public profile lookup is needed.
    if (search.send === '1' && /^did:[a-z0-9]+:[a-zA-Z0-9._:%-]+$/.test(params.actor)) {
      throw redirect({ to: '/me/grains/send', search: { to: params.actor }, replace: true })
    }
  },
  component: ProfileRoute,
})

function ProfileRoute() {
  const { actor } = Route.useParams()
  return <UserProfilePage actor={actor} initialSend={Route.useSearch().send === '1'} />
}
