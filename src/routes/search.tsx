import { createFileRoute } from '@tanstack/react-router'
import { SearchPage } from '~/features/search/SearchPage'

export const Route = createFileRoute('/search')({
  validateSearch: (search: Record<string, unknown>): { q?: string } => ({
    q: typeof search.q === 'string' ? search.q.trim() || undefined : undefined,
  }),
  component: SearchPage,
})
