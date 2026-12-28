import { expect, it } from 'vitest'
import { loginReturnTo } from '../session/login-redirect'
import { meetingLink, readCheckin } from './participation'

it('extracts only the Tencent link and rejects unsafe schemes and credentials', () => {
  const url = 'https://meeting.tencent.com/dm/ab12?source=invite'
  expect(meetingLink('点击链接入会：' + url + '\n会议号 123456')).toBe(url)
  expect(meetingLink('https://example.org/room')).toBe('https://example.org/room')
  for (const value of ['http://meeting.tencent.com/', 'https://user@host/path', 'javascript:alert(1)', 'https://']) expect(meetingLink(value)).toBe('')
})
it('preserves the check-in fragment through login and accepts only this event on this site', () => {
  const origin = 'https://xjdao.net'
  const path = '/events/123#checkin=SFMy.abc-_1.xy'
  expect(readCheckin(origin + loginReturnTo(path), origin, '123')).toBe('SFMy.abc-_1.xy')
  for (const value of ['https://example.org' + path, origin + path.replace('123','456'), origin + path + '&more', origin + '/events/123']) expect(() => readCheckin(value, origin, '123')).toThrow()
})
