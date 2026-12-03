import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'

import { NodeContactCard, NodeIntroCard, formatPhone, splitNodeDescription } from './NodeContact'

// 线上节点介绍的常见写法（示例数据）
const description = '示例合作社成立于2020年，在村里做生态种植和自然教育。\n地址：sample.web5.xjdao.xyz\n管理：示例用户  13800138000\n客服微信：sample_wx01'

it('把带标签的地址 / 电话 / 微信行抽成联系方式，其余留作介绍', () => {
  expect(splitNodeDescription(description)).toEqual({
    intro: '示例合作社成立于2020年，在村里做生态种植和自然教育。',
    contact: [
      { kind: 'address', label: '地址', value: 'sample.web5.xjdao.xyz' },
      { kind: 'phone', label: '管理 示例用户', value: '13800138000' },
      { kind: 'wechat', label: '微信', value: 'sample_wx01' },
    ],
  })
  // 没按格式写的节点整段当介绍，一个字不丢
  expect(splitNodeDescription('荣誉节点')).toEqual({ intro: '荣誉节点', contact: [] })
  expect(splitNodeDescription(null)).toEqual({ intro: '', contact: [] })
  expect(formatPhone('13800138000')).toBe('138 0013 8000')
  expect(formatPhone('400800')).toBe('400800')
})

it('电话是 tel: 链接（3-4-4 显示），微信号旁有复制按钮，介绍只留正文', () => {
  const contact = renderToStaticMarkup(<NodeContactCard description={description} />)
  expect(contact).toContain('href="tel:13800138000"')
  expect(contact).toContain('138 0013 8000')
  expect(contact).toContain('微信 sample_wx01')
  expect(contact).toContain('复制')
  expect(contact).not.toContain('客服微信')
  const intro = renderToStaticMarkup(<NodeIntroCard description={description} />)
  expect(intro).toContain('节点介绍')
  expect(intro).toContain('class="business-description node-intro-text"')
  expect(intro).toContain('成立于2020年')
  expect(intro).not.toContain('管理：')
  // 「展开」要等浏览器量过高度才出现，服务端渲染里没有
  expect(intro).not.toContain('展开')
})

it('没有联系方式的节点只显示介绍', () => {
  expect(renderToStaticMarkup(<NodeContactCard description="荣誉节点" />)).toBe('')
  const html = renderToStaticMarkup(<NodeIntroCard description="荣誉节点" />)
  expect(html).toContain('<h2>介绍</h2>')
  expect(html).toContain('荣誉节点')
  expect(renderToStaticMarkup(<NodeIntroCard description={null} />)).toBe('')
})
