import { createCsrfMiddleware, createStart } from '@tanstack/react-start'
import { serverFunctionFetch } from './lib/server-function-fetch'

export const startInstance = createStart(() => ({
  // A custom start entry replaces Start's implicit CSRF middleware.
  requestMiddleware: [createCsrfMiddleware({
    filter: (ctx) => ctx.handlerType === 'serverFn',
    // Traefik terminates TLS. Older browsers use Origin/Referer instead of Sec-Fetch-Site.
    origin: (origin, ctx) => {
      const url = new URL(ctx.request.url)
      if (url.host === 'xjdao.xyz' || url.host === 'www.xjdao.xyz') {
        return origin === `https://${url.host}`
      }
      return origin === url.origin
    },
  })],
  serverFns: { fetch: serverFunctionFetch },
}))
