import { Button } from '@astryxdesign/core/Button'
import { Check } from 'lucide-react'
import { TextArea } from '~/components/AutoTextArea'
import { useBlocker, useNavigate, useRouter } from '@tanstack/react-router'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ImagePicker } from '~/components/ContentImages'
import { DetailDialog } from '~/components/DetailDialog'
import { LoadingState } from '~/components/LoadingState'
import { prepareImage, readFileBase64, readImageAspectRatio } from '~/lib/images'
import type { PdsImage } from '~/lib/models'
import type { FormCloseState } from '~/lib/form-state'
import type { RiceTask } from '../tasks/types'
import type { RiceEvent } from '../events/api'
import { MAX_POST_IMAGE_BYTES, MAX_POST_TEXT_LENGTH, newPostRecordKey } from '~/lib/pds'
import { LoginPage } from '../session/LoginPage'
import { getNodes, type CommunityNode } from '../nodes/api'
import { EventCreateForm } from '../events/EventCreateForm'
import { TaskCreatePage } from '../tasks/TaskCreatePage'
import { useStoredSession } from '../session/session'
import { createTextPost, createdPostView, prependCachedPost, uploadPostImage } from './api'
import { deletePostDraft, readPostDraft, savePostDraft, type PostDraft } from './post-draft'
import { errorMessage } from '~/lib/util'
import './compose-topics.css'

export type ComposeKind = 'post' | 'activity' | 'task'
const composeKinds: Array<{ value: ComposeKind; label: string }> = [{ value: 'post', label: '发帖' }, { value: 'task', label: '发任务' }, { value: 'activity', label: '发活动' }]
/** 发帖框下面一行话题胶囊，点一下在光标处插入「话题 + 空格」。 */
export const POST_TOPICS = ['#谢谢', '#求助', '#活动']
/** 话题后面得是结尾、空白、# 或标点才算已经有：#谢谢卡 不算已经有 #谢谢。前面不限，紧跟文字的 #谢谢 也算。 */
export function hasTopic(text: string, topic: string) {
  const escaped = topic.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`${escaped}(?=$|[\\s#，。！？、,.!?])`).test(text)
}
/** 在选区 [start, end) 处插入「话题 + 空格」，返回新正文和插入后的光标位置 */
export function insertTopic(text: string, start: number, end: number, topic: string) {
  const insertion = `${topic} `
  return { text: text.slice(0, start) + insertion + text.slice(end), caret: start + insertion.length }
}
export type ComposeInitialData = {
  token: string
  kind: ComposeKind
  editId?: string
  managedNodes: CommunityNode[]
  nodesError: string
  postDraft: PostDraft | null
  postDraftError: string
  taskDraft: RiceTask | null
  taskDraftError: string
  eventDraft: RiceEvent | null
  eventDraftError: string
}
type ComposePanelProps = { initialKind?: ComposeKind; editId?: string; initialData?: ComposeInitialData | null }
export function ComposePanel(props: ComposePanelProps) {
  const { session } = useStoredSession()
  return <ComposeContent key={session?.user.id ?? 'guest'} {...props} />
}

function ComposeContent({ initialKind = 'post', editId, initialData }: ComposePanelProps) {
  const { session, isReady } = useStoredSession()
  const loaded = initialData?.token === session?.token ? initialData : null
  const startingKind = editId ? initialKind : loaded && !loaded.managedNodes.length ? 'post' : initialKind
  const navigate = useNavigate()
  const router = useRouter()
  const mounted = useRef(false)
  useEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])
  const [kind, setKind] = useState(startingKind)
  const [visitedKinds, setVisitedKinds] = useState<ComposeKind[]>([startingKind])
  const [managedNodes, setManagedNodes] = useState<CommunityNode[] | null>(loaded?.managedNodes ?? null)
  useEffect(() => {
    if (!session || loaded) return
    let active = true
    setManagedNodes(null)
    // Managed nodes use the same owner check as task and activity creation.
    void getNodes({ data: { token: session.token, mine: 'managed' } })
      .then((nodes) => {
        if (!active) return
        const allowed = nodes.length > 0
        setManagedNodes(nodes)
        if (!allowed) setKind('post')
      })
      .catch((reason) => {
        if (!active) return
        setManagedNodes([])
        setKind('post')
        setError(errorMessage(reason, '暂时无法加载发布选项'))
      })
    return () => { active = false }
  }, [session?.token])
  const [text, setText] = useState(loaded?.postDraft?.text ?? '')
  const [error, setError] = useState(loaded?.nodesError || loaded?.postDraftError || '')
  const [busy, setBusy] = useState(false)
  const [draftReady, setDraftReady] = useState(Boolean(loaded))
  const [savedPost, setSavedPost] = useState<{ text: string; files: File[] }>(loaded?.postDraft ?? { text: '', files: [] })
  const [postDraftStored, setPostDraftStored] = useState(Boolean(loaded?.postDraft))
  const [confirmClose, setConfirmClose] = useState(false)
  const [savingDrafts, setSavingDrafts] = useState(false)
  const [closeError, setCloseError] = useState('')
  const decision = useRef<((leave: boolean) => void) | null>(null)
  const [notice, setNotice] = useState(loaded?.postDraft ? '已恢复帖子草稿（保存在当前浏览器）。' : '')
  const [childStates, setChildStates] = useState<Record<'activity' | 'task', FormCloseState>>({ activity: { dirty: false, busy: false }, task: { dirty: false, busy: false } })
  const updateActivity = useCallback((state: FormCloseState) => setChildStates(current => current.activity.dirty === state.dirty && current.activity.busy === state.busy ? current : { ...current, activity: state }), [])
  const updateTask = useCallback((state: FormCloseState) => setChildStates(current => current.task.dirty === state.dirty && current.task.busy === state.busy ? current : { ...current, task: state }), [])
  const [files, setFiles] = useState<File[]>(loaded?.postDraft?.files ?? [])
  const [previews, setPreviews] = useState<Array<{ src: string; alt: string }>>([])
  const uploadedImages = useRef(new Map<File, PdsImage>())
  const postRequest = useRef<{ rkey: string; createdAt: string } | null>(loaded?.postDraft?.request ?? null)
  const postBody = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!session || loaded) return
    let active = true
    void readPostDraft(session.pds.did).then(draft => {
      if (!active || !draft) return
      setText(draft.text); setFiles(draft.files); setSavedPost(draft); postRequest.current = draft.request
      setPostDraftStored(true)
      setNotice('已恢复帖子草稿（保存在当前浏览器）。')
    }).catch(() => { if (active) setError('无法读取帖子草稿，请检查浏览器存储权限。') })
      .finally(() => { if (active) setDraftReady(true) })
    return () => { active = false }
  }, [session?.pds.did])
  useEffect(() => () => decision.current?.(false), [])
  const dirtyPost = text !== savedPost.text || files.length !== savedPost.files.length || files.some((file, index) => file !== savedPost.files[index])
  const dirty = dirtyPost || childStates.activity.dirty || childStates.task.dirty
  const submitting = busy || savingDrafts || childStates.activity.busy || childStates.task.busy
  const closeState = useRef<FormCloseState>({ dirty: false, busy: false })
  useEffect(() => { closeState.current = { dirty, busy: submitting } }, [dirty, submitting])
  const requestLeave = async () => {
    if (closeState.current.busy || decision.current) return false
    if (!closeState.current.dirty) return true
    setCloseError(''); setConfirmClose(true)
    return new Promise<boolean>(resolve => { decision.current = resolve })
  }
  useBlocker({
    shouldBlockFn: async () => !(await requestLeave()),
    enableBeforeUnload: () => closeState.current.dirty || closeState.current.busy,
  })
  const finishClose = (leave: boolean) => {
    const resolve = decision.current
    decision.current = null
    setConfirmClose(false)
    resolve?.(leave)
  }
  const saveAndClose = async () => {
    if (!session || savingDrafts) return
    setSavingDrafts(true); setCloseError('')
    try {
      if (dirtyPost) {
        const hasContent = Boolean(text.trim() || files.length)
        if (hasContent) await savePostDraft(session.pds.did, { text, files, request: postRequest.current })
        else await deletePostDraft(session.pds.did)
        if (!mounted.current) return
        setSavedPost({ text, files })
        setPostDraftStored(hasContent)
      }
      for (const type of ['task', 'activity'] as const) {
        if (childStates[type].dirty && !(await childStates[type].saveDraft?.())) {
          setKind(type)
          throw new Error(`${type === 'task' ? '任务' : '活动'}草稿未保存，请关闭此提示并检查表单中的错误。`)
        }
      }
      if (mounted.current) finishClose(true)
    } catch (reason) {
      if (mounted.current) setCloseError(errorMessage(reason, '草稿保存失败，内容仍保留在页面中，请重试。'))
    } finally { if (mounted.current) setSavingDrafts(false) }
  }
  const published = async (publishedKind: ComposeKind, itemId?: string) => {
    const remaining = composeKinds.filter(item => item.value !== publishedKind && (item.value === 'post' ? dirtyPost : childStates[item.value].dirty))
    if (publishedKind !== 'post') {
      setChildStates(current => ({ ...current, [publishedKind]: { dirty: false, busy: false } }))
      if (!editId) setVisitedKinds(current => current.filter(value => value !== publishedKind))
    }
    if (remaining.length) { setKind(remaining[0].value); setNotice('发布成功，其他类型的未保存内容已保留。'); return }
    closeState.current = { dirty: false, busy: false }
    if (publishedKind === 'task' && itemId) await navigate({ to: '/tasks/$taskId', params: { taskId: itemId } })
    else if (publishedKind === 'activity' && editId && itemId) {
      router.clearCache({ filter: match => match.routeId === '/events_/$eventId' && match.params.eventId === itemId })
      await navigate({ to: '/events/$eventId', params: { eventId: itemId } })
    }
    else await navigate({ to: publishedKind === 'activity' ? '/events' : '/' })
  }
  useEffect(() => {
    const images = files.map((file) => ({ src: URL.createObjectURL(file), alt: file.name.replace(/\.[^.]+$/, '') }))
    setPreviews(images)
    return () => images.forEach((image) => URL.revokeObjectURL(image.src))
  }, [files])
  const submit = async () => {
    if (!session || (!text.trim() && !files.length) || busy) return
    setBusy(true); setError('')
    postRequest.current ??= { rkey: newPostRecordKey(), createdAt: new Date().toISOString() }
    try {
      // Persist the retry key before publishing a restored draft, including uncertain responses.
      if (postDraftStored) {
        await savePostDraft(session.pds.did, { text, files, request: postRequest.current })
        if (!mounted.current) return
        setSavedPost({ text, files })
      }
      const images: PdsImage[] = []
      for (const file of files) {
        let image = uploadedImages.current.get(file)
        if (!image) {
          const prepared = await prepareImage(file, MAX_POST_IMAGE_BYTES)
          const aspectRatio = await readImageAspectRatio(prepared)
          const blob = await uploadPostImage({ data: { accessJwt: session.pds.access_jwt, contentType: prepared.type, base64: await readFileBase64(prepared) } })
          image = { image: blob, alt: file.name.replace(/\.[^.]+$/, ''), aspectRatio }
          uploadedImages.current.set(file, image)
        }
        images.push(image)
      }
      const result = await createTextPost({ data: { token: session.token, did: session.pds.did, accessJwt: session.pds.access_jwt, text: text.trim(), category: 'post', images, ...postRequest.current } })
      // 发出去了就不再留草稿:留着的重试键下次发帖会撞上这条已经发布的帖子
      await deletePostDraft(session.pds.did)
      if (!mounted.current) return
      prependCachedPost(createdPostView(result, session), session.pds.did)
      window.dispatchEvent(new Event('posts-changed'))
      setText(''); setFiles([]); setSavedPost({ text: '', files: [] }); setPostDraftStored(false); uploadedImages.current.clear(); postRequest.current = null
      await published('post')
    } catch (e) { if (mounted.current) setError(errorMessage(e, '发布失败')) } finally { if (mounted.current) setBusy(false) }
  }
  if (!isReady) return <LoadingState label="正在加载…" />
  if (!session) return <LoginPage />
  if (managedNodes === null || !draftReady) return <LoadingState label="正在恢复发布内容…" />
  if (editId && loaded?.editId !== editId) return <p className="inline-error" role="alert">无法加载要编辑的内容，请重新打开详情页。</p>
  if (editId && loaded?.nodesError) return <p className="inline-error" role="alert">{loaded.nodesError}</p>
  if (editId && initialKind === 'task' && (!loaded?.taskDraft || loaded.taskDraft.id !== editId || loaded.taskDraft.status === 'completed' || !loaded.taskDraft.allowed_actions.includes('edit'))) return <p className="inline-error" role="alert">{loaded?.taskDraftError || '此任务目前不能编辑。'}</p>
  if (editId && initialKind === 'activity' && (!loaded?.eventDraft || loaded.eventDraft.id !== editId || loaded.eventDraft.status === 'completed' || !loaded.eventDraft.allowed_actions.includes('edit'))) return <p className="inline-error" role="alert">{loaded?.eventDraftError || '此活动目前不能编辑。'}</p>
  const selectedNode = editId ? initialKind === 'task' ? loaded?.taskDraft?.node : loaded?.eventDraft?.node : null
  const publishNodes: Array<Pick<CommunityNode, 'id' | 'name'>> = selectedNode && !managedNodes.some(node => node.id === selectedNode.id) ? [selectedNode, ...managedNodes] : managedNodes
  const canPublishToNode = publishNodes.length > 0
  // 发任务:节点管理员,或节点用户、平台授权的个人、后台超管(后三者用自己的稻米);发活动仍要节点
  const canPublishTask = canPublishToNode || session.user.node_member || session.user.can_publish_tasks || session.user.superuser
  const availableKinds = composeKinds.filter((item) => editId ? item.value === initialKind : item.value === 'post' || (item.value === 'task' ? canPublishTask : canPublishToNode))
  const selectKind = (value: ComposeKind) => { setKind(value); setVisitedKinds((visited) => visited.includes(value) ? visited : [...visited, value]) }
  // 话题插到光标处；插完输入框重新聚焦，光标落在插入内容之后
  const addTopic = (topic: string) => {
    if (busy || hasTopic(text, topic)) return
    const field = postBody.current?.querySelector('textarea')
    const result = insertTopic(text, field ? field.selectionStart : text.length, field ? field.selectionEnd : text.length, topic)
    setText(result.text)
    window.setTimeout(() => { field?.focus(); field?.setSelectionRange(result.caret, result.caret) }, 0)
  }
  return <div className="page compose-page">{availableKinds.length > 1 && <div className="compose-type-tabs filter-buttons" role="group" aria-label="发布类型">{availableKinds.map((item) => <Button label={item.label} variant="ghost" className={kind === item.value ? 'active' : undefined} aria-pressed={kind === item.value} isDisabled={submitting} onClick={() => selectKind(item.value)} key={item.value} />)}</div>}{notice && <p className="form-notice" role="status">{notice}</p>}
    {!editId && <div hidden={kind !== 'post'}><div className="form-stack"><div className="compose-post-body" ref={postBody}><TextArea rows={4} isDisabled={busy} label="想分享什么" value={text} onChange={setText} placeholder="分享你的见闻、想法或近况… 输入 #话题" width="100%" />
      <div className="compose-topics" role="group" aria-label="话题">{POST_TOPICS.map((topic) => { const added = hasTopic(text, topic); return <button type="button" className="compose-topic" key={topic} aria-disabled={added || undefined} disabled={busy} onClick={() => addTopic(topic)}>{added ? <Check strokeWidth={1.75} aria-hidden="true" /> : null}{added ? topic.slice(1) : topic}</button> })}</div>
      <p className="compose-character-count">{text.trim().length}/{MAX_POST_TEXT_LENGTH}</p></div><ImagePicker images={previews} onSelect={(selected) => setFiles((current) => [...current, ...selected])} onRemove={(index) => setFiles((current) => current.filter((_, i) => i !== index))} disabled={busy} />{error && <p className="form-error" role="alert">{error}</p>}<div className="publish-step-actions"><Button label="发布帖子" variant="primary" isLoading={busy} isDisabled={!session || (!text.trim() && !files.length) || text.trim().length > MAX_POST_TEXT_LENGTH || busy} clickAction={submit} /></div></div></div>}
    {canPublishToNode && visitedKinds.includes('activity') && <div hidden={kind !== 'activity'}><EventCreateForm key={session.token} session={session} nodes={publishNodes} initialDraft={loaded?.kind === 'activity' ? loaded.eventDraft : undefined} initialError={loaded?.eventDraftError} editing={Boolean(editId)} onPublished={id => published('activity', id)} onCloseStateChange={updateActivity} /></div>}
    {canPublishTask && visitedKinds.includes('task') && <div hidden={kind !== 'task'}><TaskCreatePage key={session.token} session={session} nodes={publishNodes} initialDraft={loaded?.kind === 'task' ? loaded.taskDraft : undefined} initialError={loaded?.taskDraftError} editing={Boolean(editId)} onPublished={id => { void published('task', id) }} onCloseStateChange={updateTask} /></div>}
    {confirmClose && <DetailDialog title={editId ? '放弃修改' : '保存草稿'} className="post-dialog business-dialog compose-close-dialog" onClose={() => { if (!savingDrafts) finishClose(false) }}><div className="business-panel form-stack"><p>{editId ? '修改尚未保存。确定离开吗？' : '有内容尚未保存。请问是保存草稿还是直接关闭？'}</p>{!editId && dirtyPost && <p className="muted">帖子草稿含图片，仅保存在当前浏览器，重新打开发布页面可继续编辑。</p>}{closeError && <p className="form-error" role="alert">{closeError}</p>}<div className="form-actions"><Button label={editId ? '放弃修改' : '直接关闭'} variant="secondary" isDisabled={savingDrafts} clickAction={() => finishClose(true)} />{editId ? <Button label="继续编辑" variant="primary" onClick={() => finishClose(false)} /> : <Button label="保存草稿" variant="primary" isLoading={savingDrafts} isDisabled={savingDrafts} clickAction={saveAndClose} />}</div></div></DetailDialog>}
  </div>
}
