import { Button } from '@astryxdesign/core/Button'
import { TextInput } from '@astryxdesign/core/TextInput'
import { Link, useNavigate, useRouterState } from '@tanstack/react-router'
import { LogIn } from 'lucide-react'
import { useRef, useState } from 'react'

import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl'
import { VerificationCodeButton } from '../account/VerificationCodeButton'
import { loginEmailRice, loginRice } from '~/features/session/api'
import { useStoredSession } from '~/features/session/session'
import { PasswordInput } from '~/components/PasswordInput'
import { loginReturnTo } from './login-redirect'
import { useAuthOptions } from './useAuthOptions'
import { errorMessage } from '~/lib/util'

export function LoginPage({ returnTo }: { returnTo?: string }) {
  const [mode, setMode] = useState('password')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const identifierInput = useRef<HTMLInputElement>(null)
  const passwordInput = useRef<HTMLInputElement>(null)
  const { saveSession } = useStoredSession()
  const navigate = useNavigate()
  const currentHref = useRouterState({ select: (state) => state.location.href })
  const destination = loginReturnTo(returnTo ?? currentHref)
  const { options } = useAuthOptions()

  const otp = options?.email_otp_enabled && mode === 'email'
  const validEmail = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())

  const submit = async () => {
    if (busy) return
    if (otp && (!validEmail || !/^[0-9]{6}$/.test(code))) {
      setError('请输入邮箱和 6 位验证码')
      return
    }
    const submittedIdentifier = identifierInput.current?.value.trim() || identifier.trim()
    const submittedPassword = passwordInput.current?.value || password
    if (!otp && (!submittedIdentifier || !submittedPassword)) {
      setError('请输入手机号或邮箱和密码')
      return
    }
    setError('')
    setBusy(true)
    try {
      const session = otp ? await loginEmailRice({ data: { email: email.trim(), code } }) : await loginRice({
        data: { identifier: submittedIdentifier, password: submittedPassword },
      })
      saveSession(session)
      await navigate({ href: destination, replace: true })
    } catch (reason) {
      setError(errorMessage(reason, '登录失败'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="page narrow-page account-entry-page">
      <section className="page-intro">
        <div className="eyebrow">欢迎回来</div>
        <h1>登录</h1>
        <p>登录后即可发布内容、参与节点互动。</p>
      </section>

      <section className="login-card">
        <div className="login-icon" aria-hidden="true">
          <LogIn size={30} />
        </div>
        {options?.email_otp_enabled ? (
          <SegmentedControl label="登录方式" layout="fill" value={mode} onChange={value => {
            if (busy) return
            setMode(value)
            setError('')
            setCode('')
            setSent(false)
          }}>
            <SegmentedControlItem value="password" label="密码登录" />
            <SegmentedControlItem value="email" label="邮箱验证码" />
          </SegmentedControl>
        ) : null}
        {otp ? <>
          <TextInput label="邮箱" type="email" width="100%" value={email} isDisabled={busy}
            placeholder="输入账号已绑定的邮箱" onChange={value => {
              setEmail(value)
              setSent(false)
              setCode('')
              setError('')
            }} />
          <div className="code-row">
            <TextInput label="验证码" placeholder="6 位数字" width="100%" value={code}
              isDisabled={busy} onChange={value => setCode(value.trim())} onEnter={submit} />
            <VerificationCodeButton channel="email" purpose="login" contact={email}
              disabled={busy || !validEmail} onError={setError}
              onSent={() => { setSent(true); setError('') }} />
          </div>
          {sent ? <p role="status">若邮箱已绑定账号，请查收登录验证码，5 分钟内有效。</p> : null}
        </> : <>
          <TextInput
            ref={identifierInput}
            label="手机号或邮箱"
            value={identifier}
            onChange={setIdentifier}
            placeholder="输入注册时验证的手机号或邮箱"
            description="请使用已验证的手机号或邮箱登录，昵称不能用于登录。"
            width="100%"
            hasAutoFocus
          />
          <PasswordInput ref={passwordInput} label="密码" value={password} onChange={setPassword} placeholder="输入密码" width="100%" onEnter={submit} />
        </>}
        {error ? <div className="form-error">{error}</div> : null}
        <div className="form-actions">
          <Button label="登录" isDisabled={busy} variant="primary" size="lg" clickAction={submit} />
        </div>
        {options?.semi_enabled ? <div className="form-actions">
          <Button label="使用 Semi 登录" variant="secondary" size="lg"
            onClick={() => { window.location.href = `/auth/semi/login?returnTo=${encodeURIComponent(destination)}` }} />
        </div> : null}
        <div className="login-links">
          <Link to="/register" search={{ returnTo: destination }}>创建账号</Link>
          <Link to="/forgot-password">忘记密码？</Link>
        </div>
      </section>
    </div>
  )
}
