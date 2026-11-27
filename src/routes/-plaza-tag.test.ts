import { expect, it } from 'vitest'

import { isPlazaTag, PLAZA_TAGS } from '~/features/feed/tags'

it('accepts the five plaza tags and rejects anything else', () => {
  expect(PLAZA_TAGS).toEqual(['活动', '任务', '商品', '谢谢', '乡建日报'])
  expect(isPlazaTag('谢谢')).toBe(true)
  expect(isPlazaTag('乡建日报')).toBe(true)
  expect(isPlazaTag('#谢谢')).toBe(false)
  expect(isPlazaTag('随便')).toBe(false)
  expect(isPlazaTag(undefined)).toBe(false)
})
