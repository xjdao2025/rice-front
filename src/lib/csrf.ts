import { createCsrfMiddleware } from '@tanstack/react-start'

export const csrfMiddleware = createCsrfMiddleware({
  filter: ctx => ctx.handlerType === 'serverFn',
  // Traefik terminates TLS. Never let an alias or forwarded header authorize another host.
  origin: (origin, ctx) => {
    const url = new URL(ctx.request.url)
    const configured = process.env.PUBLIC_ORIGINS
    if (configured === undefined) return origin === url.origin
    return origin === `https://${url.host}` &&
      configured.split(',').some(value => value.trim() === origin)
  },
})
