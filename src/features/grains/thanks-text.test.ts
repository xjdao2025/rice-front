import { expect, it } from 'vitest'
import { thanksText } from './thanks-text'

it('没填留言时，感谢文案带对方昵称、稻米数量和我的主页', () => {
  expect(thanksText({ recipientName: '小麦', amount: 20, senderName: '小禾', senderHandle: 'xiaohe' }))
    .toBe('谢谢小麦，给你送了 20 稻米 —— 小禾\nxjdao.xyz/profile/xiaohe')
  expect(thanksText({ recipientName: '小麦', amount: 20, memo: '   ', senderName: '小禾', senderHandle: 'xiaohe' }))
    .toBe('谢谢小麦，给你送了 20 稻米 —— 小禾\nxjdao.xyz/profile/xiaohe')
})

it('填了留言时，文案以留言开头', () => {
  expect(thanksText({ recipientName: '小麦', amount: 5, memo: '摊位辛苦啦', senderName: '小禾', senderHandle: 'xiaohe' }))
    .toBe('摊位辛苦啦\n—— 小禾 送了 5 稻米\nxjdao.xyz/profile/xiaohe')
})
