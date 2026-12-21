import { createStart } from '@tanstack/react-start'
import { csrfMiddleware } from './lib/csrf'
import { serverFunctionFetch } from './lib/server-function-fetch'

export const startInstance = createStart(() => ({
  // A custom start entry replaces Start's implicit CSRF middleware.
  requestMiddleware: [csrfMiddleware],
  serverFns: { fetch: serverFunctionFetch },
}))
