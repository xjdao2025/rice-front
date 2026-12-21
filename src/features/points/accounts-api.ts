import { createServerFn } from '@tanstack/react-start'
import { backendData } from '~/lib/http'
import { credential, id, object, text } from '~/lib/validation'

export type PointAccount = {
  is_rice: boolean; id: string; point_id: string; code: string; name: string | null
  purpose: string; status: string; point_status: string; is_default: boolean
  available: string; held: string
}
export const listAccounts = createServerFn({ method: 'POST' })
  .validator(object({ token: credential }))
  .handler(({ data }) => backendData<PointAccount[]>('/api/point-accounts', { token: data.token }))
export const createAccount = createServerFn({ method: 'POST' })
  .validator(object({ token: credential, pointId: id, name: text(80, 1), purpose: text(20, 1) }))
  .handler(({ data }) => backendData<{ id: string }>('/api/point-accounts', { token: data.token, method: 'POST',
    json: { point_id: data.pointId, name: data.name, purpose: data.purpose } }))
export const renameAccount = createServerFn({ method: 'POST' })
  .validator(object({ token: credential, accountId: id, name: text(80, 1) }))
  .handler(({ data }) => backendData<{ id: string }>(`/api/point-accounts/${data.accountId}`, { token: data.token, method: 'PATCH', json: { name: data.name } }))
export const setDefaultAccount = createServerFn({ method: 'POST' })
  .validator(object({ token: credential, pointId: id, accountId: id }))
  .handler(({ data }) => backendData<{ id: string }>(`/api/point-account-defaults/${data.pointId}`, { token: data.token, method: 'PUT', json: { account_id: data.accountId } }))
