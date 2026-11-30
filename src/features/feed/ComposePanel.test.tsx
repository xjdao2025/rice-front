import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import type { RiceSession } from '~/lib/models'

const sessionState = vi.hoisted(() => ({ user: {} as Record<string, unknown> }))

vi.mock('@tanstack/react-router', async original => ({
  ...await original<typeof import('@tanstack/react-router')>(),
  useNavigate: () => async () => undefined,
  useRouter: () => ({ clearCache: () => undefined }),
  useBlocker: () => undefined,
}))
vi.mock('../session/session', () => ({ useStoredSession: () => ({ session: { token: 'token', user: sessionState.user as unknown as RiceSession['user'], pds: { did: 'did:example:account' } } as RiceSession, isReady: true }) }))

import { ComposePanel, hasTopic, insertTopic, POST_TOPICS, type ComposeInitialData } from './ComposePanel'

it.each([['task', 'taskDraft', '任务'], ['activity', 'eventDraft', '活动']] as const)('blocks direct edits of completed %s records', (kind, draftKey, label) => {
  const initialData = {
    token: 'token', kind, editId: 'done', managedNodes: [{ id: 'node', name: '社区' }],
    nodesError: '', postDraft: null, postDraftError: '', taskDraft: null, taskDraftError: '', eventDraft: null, eventDraftError: '',
    [draftKey]: { id: 'done', status: 'completed', allowed_actions: ['edit'] },
  } as unknown as ComposeInitialData
  const html = renderToStaticMarkup(<ComposePanel initialKind={kind} editId="done" initialData={initialData} />)
  expect(html).toContain(`此${label}目前不能编辑。`)
})

// 发活动永远要节点,所以没有可管节点的人只会看到发帖 + 发任务两个入口
it('发任务入口给节点用户、平台授权的人和后台超管，发活动仍要节点', () => {
  const initialData = {
    token: 'token', kind: 'post', managedNodes: [], nodesError: '',
    postDraft: null, postDraftError: null, taskDraft: null, taskDraftError: null, eventDraft: null, eventDraftError: null,
  } as unknown as ComposeInitialData
  const render = () => renderToStaticMarkup(<ComposePanel initialData={initialData} />)

  sessionState.user = { id: 'account' }
  expect(render()).not.toContain('发任务')

  sessionState.user = { id: 'account', node_member: true }
  const nodeMember = render()
  expect(nodeMember).toContain('发任务')
  expect(nodeMember).not.toContain('发活动')

  sessionState.user = { id: 'account', can_publish_tasks: true }
  expect(render()).toContain('发任务')

  sessionState.user = { id: 'account', superuser: true }
  expect(render()).toContain('发任务')
})

it('发帖框下面有话题胶囊，正文里已有的话题显示为「已加」', () => {
  const base = {
    token: 'token', kind: 'post', managedNodes: [], nodesError: '', taskDraft: null, taskDraftError: null, eventDraft: null, eventDraftError: null,
  } as unknown as ComposeInitialData
  sessionState.user = { id: 'account' }
  const html = renderToStaticMarkup(<ComposePanel initialData={{ ...base, postDraft: { text: '今天 #求助 找人', files: [], request: null } as unknown as ComposeInitialData['postDraft'], postDraftError: '' }} />)
  expect(html).toContain('class="compose-topics" role="group" aria-label="话题"')
  const chips = html.slice(html.indexOf('aria-label="话题"'), html.indexOf('compose-character-count'))
  expect(POST_TOPICS).toEqual(['#谢谢', '#求助', '#活动'])
  for (const topic of ['#谢谢', '#活动']) expect(chips).toContain(`>${topic}</button>`)
  expect(chips).not.toContain('>#求助</button>')
  expect(chips).toMatch(/aria-disabled="true"[^>]*><svg[^>]*>.*?<\/svg>求助<\/button>/)
  expect(renderToStaticMarkup(<ComposePanel initialData={base} />)).not.toContain('aria-disabled="true"')
})

it('话题插入：在光标处插入话题加空格，光标落到插入内容之后；边界判定不把 #谢谢卡 当成 #谢谢', () => {
  expect(insertTopic('今天 帮了人', 3, 3, '#谢谢')).toEqual({ text: '今天 #谢谢 帮了人', caret: 7 })
  expect(insertTopic('替换这段', 0, 2, '#活动')).toEqual({ text: '#活动 这段', caret: 4 })
  expect(insertTopic('', 0, 0, '#求助')).toEqual({ text: '#求助 ', caret: 4 })
  expect(hasTopic('#谢谢 帮了人', '#谢谢')).toBe(true)
  expect(hasTopic('帮了人 #谢谢', '#谢谢')).toBe(true)
  expect(hasTopic('帮了人#谢谢', '#谢谢')).toBe(true)
  expect(hasTopic('#谢谢卡 做好了', '#谢谢')).toBe(false)
  expect(hasTopic('发一个#活动报名', '#活动')).toBe(false)
  expect(hasTopic('帮了人', '#谢谢')).toBe(false)
})
