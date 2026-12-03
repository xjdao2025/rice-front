import { useRouter } from '@tanstack/react-router'

export const SHARE_OK = '总览已复制，到发帖页长按粘贴'
export const SHARE_FAIL = '没复制成功，长按文字手动复制'

/** 跨路由保留的 toast：useToast 挂在组件树里，跳到 /compose 就没了，所以这里直接往 body 挂一个 .xj-toast，2400ms 后移除。 */
export function flashToast(body: string, type: 'success' | 'error' = 'success') {
  if (typeof document === 'undefined') return
  const node = document.createElement('div')
  node.className = `xj-toast${type === 'error' ? ' xj-toast--error' : ''}`
  node.setAttribute('role', type === 'error' ? 'alert' : 'status')
  node.textContent = body
  document.body.append(node)
  window.setTimeout(() => node.remove(), 2400)
}

/** 「分享到广场」：复制总览后打开发帖页；失败只弹 toast，不跳转。 */
export async function shareToPlaza(text: string, open: () => void | Promise<unknown>, copy: (text: string) => Promise<void> = (value) => navigator.clipboard.writeText(value)) {
  try {
    await copy(text)
  } catch {
    flashToast(SHARE_FAIL, 'error')
    return false
  }
  flashToast(SHARE_OK)
  await open()
  return true
}

export function useShareToPlaza() {
  const router = useRouter()
  return (text: string) => shareToPlaza(text, () => router.navigate({ to: '/compose' }))
}
