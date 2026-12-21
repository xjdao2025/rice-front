import { expect, it, vi } from 'vitest'
const api = vi.hoisted(() => ({ nodes: vi.fn(), proposals: vi.fn() }))
vi.mock('~/features/nodes/api', () => ({ getDirectory: api.nodes }))
vi.mock('~/features/alliance/api', () => ({ getProposals: api.proposals }))
vi.mock('~/features/nodes/NodesPanel', () => ({ NodesPanel: () => null }))
vi.mock('~/features/alliance/AlliancePanel', () => ({ AlliancePanel: () => null }))
import { Route as nodes } from './alliance.nodes'
import { Route as alliance } from './alliance.index'

it('loads public lists without credentials and keeps the proposal filter', async () => {
  const directory = nodes.options.loader as () => Promise<unknown>
  const proposals = alliance.options.loader as unknown as (x: { deps: { status: string } }) => Promise<unknown>
  api.nodes.mockResolvedValueOnce([{ id: 'one' }])
  api.proposals.mockResolvedValueOnce({ data: [] })
  expect(await directory()).toEqual([{ id: 'one' }])
  expect(await proposals({ deps: { status: 'passed' } })).toEqual({ data: [] })
  expect(api.nodes).toHaveBeenCalledWith()
  expect(api.proposals).toHaveBeenCalledWith({ data: { status: 'passed' } })
  api.nodes.mockRejectedValueOnce(new Error('offline'))
  expect(await directory()).toBeNull()
})
