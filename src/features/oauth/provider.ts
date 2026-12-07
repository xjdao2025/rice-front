import { createServerFn } from '@tanstack/react-start'
import { backend } from '~/lib/http'
import { array, credential, object, oneOf, optional, text } from '~/lib/validation'

export const prepareRequest = createServerFn({ method: 'POST' })
  .validator(object({ client_id: text(128, 1), redirect_uri: text(2048, 1), response_type: text(20),
    state: text(512, 1), scope: text(100, 1), code_challenge: text(43, 43), code_challenge_method: text(10) }))
  .handler(({ data }) => backend<{ request: string }>('/api/oauth/requests', { method: 'POST', json: data }))

export const readConsent = createServerFn({ method: 'POST' })
  .validator(object({ token: credential, request: text(8192, 1) }))
  .handler(({ data: { token, request } }) => backend<{
    ticket: string; client_name: string; scope: string; handle: string; redirect_uri: string
  }>('/api/oauth/consent', { method: 'POST', token, json: { request } }))

export const decideConsent = createServerFn({ method: 'POST' })
  .validator(object({ token: credential, ticket: text(8192, 1), pds_token: optional(credential), decision: oneOf(['approve', 'deny']) }))
  .handler(({ data: { token, ...json } }) =>
    backend<{redirect_uri: string}>('/api/oauth/decision', { method: 'POST', token, json }))

export const registerClient = createServerFn({ method: 'POST' })
  .validator(object({ token: credential, name: text(160, 1), redirect_uri: text(2048, 1),
    scopes: array(oneOf(['identity', 'profile', 'posts:write']), 3) }))
  .handler(({ data: { token, ...json } }) =>
    backend<{ client_id: string; client_secret: string }>('/api/oauth/clients', { method: 'POST', token, json }))

export interface DeveloperApp {
  id: string
  name: string
  redirect_uri: string
  scopes: string[]
  active: boolean
}
export const listClients = createServerFn({ method: 'POST' })
  .validator(object({ token: credential }))
  .handler(({ data: { token } }) => backend<{apps: DeveloperApp[]}>('/api/oauth/clients', { token }))

export const manageClient = createServerFn({ method: 'POST' })
  .validator(object({ token: credential, id: text(128, 1), action: oneOf(['update', 'disable', 'rotate']),
    redirect_uri: optional(text(2048, 1)), scopes: optional(array(oneOf(['identity', 'profile', 'posts:write']), 3)) }))
  .handler(({ data: { token, id, ...json } }) =>
    backend<{client_id?: string; client_secret?: string}>('/api/oauth/clients/' + encodeURIComponent(id), { method: 'POST', token, json }))
