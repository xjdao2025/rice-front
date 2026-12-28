export function meetingLink(value: string) {
  // 腾讯会议邀请文本通常还包含时间、会议号和口令，只保存链接。
  const input = value.trim()
  const raw = input.match(/https:\/\/meeting\.tencent\.com\/[^\s，。；、）】<>"]+/i)?.[0] ?? input
  if (!/^https:\/\//i.test(raw) || /[\s\\]/.test(raw) || raw.length > 2048) return ''
  try {
    const url = new URL(raw)
    return url.hostname && !url.username && !url.password ? raw : ''
  } catch { return '' }
}

export function readCheckin(value: string, origin: string, eventId: string) {
  const url = new URL(value)
  const token = /^#checkin=([a-zA-Z0-9_.-]{1,512})$/.exec(url.hash)?.[1]
  if (!token || url.origin !== origin || url.pathname !== '/events/' + eventId || url.search) throw Error('请扫描本场活动的签到码')
  return token
}
