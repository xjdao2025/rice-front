import { expect, it } from 'vitest'
import { corsImageUrl, qrFileName } from './qr-export'

it('收款码文件名叫「稻米收款码-<handle>.png」', () => {
  expect(qrFileName('alice')).toBe('稻米收款码-alice.png')
  expect(qrFileName(' alice.bsky.social ')).toBe('稻米收款码-alice.bsky.social.png')
  // 文件名里不能出现路径分隔符
  expect(qrFileName('a/b')).toBe('稻米收款码-a-b.png')
  expect(qrFileName('')).toBe('稻米收款码-me.png')
})

it('头像 URL 补全域名并加 cors 参数，blob/data 不动', () => {
  expect(corsImageUrl('/img/avatar/did:plc:x/bafkreiabc', 'https://xjdao.xyz')).toBe('https://xjdao.xyz/img/avatar/did:plc:x/bafkreiabc?cors=1')
  expect(corsImageUrl('img/a.png', 'https://xjdao.xyz')).toBe('https://xjdao.xyz/img/a.png?cors=1')
  expect(corsImageUrl('https://bsky.xjdao.xyz/img/avatar/a.jpg?x=1')).toBe('https://bsky.xjdao.xyz/img/avatar/a.jpg?x=1&cors=1')
  expect(corsImageUrl('data:image/png;base64,abc')).toBe('data:image/png;base64,abc')
  expect(corsImageUrl('blob:https://xjdao.xyz/1')).toBe('blob:https://xjdao.xyz/1')
})
