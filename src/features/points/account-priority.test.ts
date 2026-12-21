import { expect, test } from 'vitest'
import { prioritizeAccounts } from './account-priority'
test('Rice default precedes other Rice accounts and other assets without changing input', () => {
  const rows = [
    { id: 'demo', is_rice: false, is_default: true },
    { id: 'shop', is_rice: true, is_default: false },
    { id: 'rice', is_rice: true, is_default: true },
  ]
  expect(prioritizeAccounts(rows).map(a => a.id)).toEqual(['rice', 'shop', 'demo'])
  expect(rows[0].id).toBe('demo')
})
