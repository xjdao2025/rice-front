import { renderToStaticMarkup } from 'react-dom/server'
import type { ReactNode } from 'react'
import { expect, it, vi } from 'vitest'
import type { SocialProfile } from '~/lib/models'

// 公开主页的资料是 useEffect 里拉的；静态渲染跑不到，这里把第一个 useState（profile）直接换成已加载的资料
const h = vi.hoisted(() => ({ profile: null as SocialProfile | null, calls: 0 }))
vi.mock('react', async (original) => {
  const actual = await original<typeof import('react')>()
  return { ...actual, useState: (initial: unknown) => {
    const state = actual.useState(initial)
    h.calls++
    return h.calls === 1 && h.profile ? [h.profile, state[1]] : state
  } }
})
vi.mock('../session/session', () => ({ useStoredSession: () => ({ session: null, isReady: true }) }))
vi.mock('./api', () => ({ getSocialProfile: vi.fn(), toggleFollow: vi.fn() }))
vi.mock('./PublicProfileContent', () => ({ PublicProfileContent: () => null }))
vi.mock('@tanstack/react-router', () => ({
  Link: ({ children, to, params }: { children: ReactNode; to: string; params?: { actor?: string } }) => <a href={to.replace('$actor', params?.actor ?? '$actor')}>{children}</a>,
  useNavigate: () => vi.fn(),
  useRouterState: () => '' as never,
}))

import { UserProfilePage } from './UserProfilePage'

const profile: SocialProfile = { did: 'did:plc:bob123', handle: 'bob.web5.xjdao.xyz', displayName: 'Bob', followersCount: 1, followsCount: 2, postsCount: 3, description: '爱种田' }

it('keeps the DID out of the profile card and shows it only inside the closed 更多信息 details', () => {
  h.profile = profile; h.calls = 0
  const html = renderToStaticMarkup(<UserProfilePage actor={profile.did} />)
  const card = html.slice(html.indexOf('social-profile-card'), html.indexOf('</section>', html.indexOf('social-profile-card')))
  expect(card).not.toContain(profile.did)
  expect(card).toContain('<p class="social-profile-handle">@bob.web5.xjdao.xyz</p>')
  expect(html).toContain('<details class="profile-more">')
  expect(html).toMatch(/<details class="profile-more"><summary>更多信息.*?<\/summary>.*?<span>DID<\/span><code>did:plc:bob123<\/code>.*?复制/)
})
