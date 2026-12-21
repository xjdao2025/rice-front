import { Button } from '@astryxdesign/core/Button'
import { useState } from 'react'
import { copyText } from '~/lib/clipboard'

export function CopyButton({ text, secret = false }: { text: string; secret?: boolean }) {
  const [result, setResult] = useState<'idle' | 'copied' | 'manual'>('idle')
  const name = secret ? '密钥' : '接收链接'
  const copy = async () => {
    setResult(await copyText(text) ? 'copied' : 'manual')
  }
  return <>
    <Button label={result === 'copied' ? '已复制' : '复制' + name} variant="primary" isDisabled={!text} onClick={() => void copy()} />
    {result === 'manual' && <div style={{ width: '100%', minWidth: 0 }}>
      <p role="alert">浏览器未允许自动复制，请长按下方文本并选择“复制”。{!secret && '在微信中也可以通过右上角菜单用浏览器打开。'}</p>
      <textarea aria-label={'手动复制' + name} readOnly rows={3} value={text}
        autoComplete="off" spellCheck={false} onFocus={event => event.currentTarget.select()}
        style={{ width: '100%', boxSizing: 'border-box', fontSize: 16, userSelect: 'text', WebkitUserSelect: 'text' }} />
    </div>}
  </>
}
