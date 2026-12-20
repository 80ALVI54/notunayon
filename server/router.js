import { config } from './config.js'
import { getSessionUser, rateLimit } from './auth.js'
import { HttpError } from './errors.js'

function compilePattern(pattern) {
  const names = []
  const regexSource = pattern
    .split('/')
    .map((segment) => {
      if (segment.startsWith(':')) {
        names.push(segment.slice(1))
        return '([^/]+)'
      }
      return segment.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    })
    .join('/')
  return { regex: new RegExp(`^${regexSource}$`), names }
}

export function createRouter(db, runtimeConfig = config) {
  const routes = []

  function add(method, pattern, handler, options = {}) {
    const { regex, names } = compilePattern(pattern)
    routes.push({ method, pattern, regex, names, handler, options })
  }

  function readBody(req, maxBytes) {
    return new Promise((resolve, reject) => {
      const chunks = []
      let total = 0
      req.on('data', (chunk) => {
        total += chunk.length
        if (total > maxBytes) {
          reject(new HttpError(413, 'Request body is too large.'))
          req.destroy()
          return
        }
        chunks.push(chunk)
      })
      req.on('end', () => resolve(Buffer.concat(chunks)))
      req.on('error', reject)
    })
  }

  async function handle(req, res) {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`)
    const pathname = url.pathname
    if (!pathname.startsWith('/api')) return false

    const ip =
      String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() ||
      req.socket.remoteAddress ||
      'unknown'
    const method = req.method === 'HEAD' ? 'GET' : req.method
    const isMutation = !['GET', 'HEAD', 'OPTIONS'].includes(method)

    const send = (status, payload, headers = {}) => {
      const body = payload === undefined ? '' : JSON.stringify(payload)
      res.writeHead(status, {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Length': Buffer.byteLength(body),
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'DENY',
        'Referrer-Policy': 'strict-origin-when-cross-origin',
        ...headers,
      })
      res.end(body)
    }

    try {
      // Global API rate limit.
      if (!rateLimit(`api:${ip}`, 1200, 60 * 1000)) {
        send(429, { error: 'Too many requests. Try again later.' })
        return true
      }

      if (method === 'OPTIONS') {
        send(204, undefined)
        return true
      }

      // Same-origin check for cookie-authenticated mutations.
      if (isMutation) {
        const origin = req.headers.origin
        if (origin && origin !== 'null') {
          let originHost = ''
          try {
            originHost = new URL(origin).host
          } catch {
            originHost = ''
          }
          const allowedHosts = new Set()
          if (req.headers.host) allowedHosts.add(String(req.headers.host))
          for (const forwarded of String(req.headers['x-forwarded-host'] || '').split(',')) {
            if (forwarded.trim()) allowedHosts.add(forwarded.trim())
          }
          if (runtimeConfig.appOrigin) {
            try {
              allowedHosts.add(new URL(runtimeConfig.appOrigin).host)
            } catch {
              // ignore invalid APP_ORIGIN
            }
          }
          // Hosted dev previews proxy requests and rewrite the Host header, so allow their origin outside production.
          const isTrustedDevPreview =
            !runtimeConfig.isProduction && /\.(freebuff\.site|style\.dev)$/.test(originHost)
          if (!allowedHosts.has(originHost) && !isTrustedDevPreview) {
            send(403, { error: 'Request origin is not allowed.' })
            return true
          }
        }
      }

      let matched = null
      let params = {}
      for (const route of routes) {
        if (route.method !== method) continue
        const match = route.regex.exec(pathname)
        if (!match) continue
        matched = route
        params = {}
        route.names.forEach((name, index) => {
          params[name] = decodeURIComponent(match[index + 1])
        })
        break
      }

      if (!matched) {
        send(404, { error: 'API endpoint not found.' })
        return true
      }

      const { options } = matched
      if (options.rateLimit) {
        const { limit, windowMs } = options.rateLimit
        if (!rateLimit(`route:${matched.pattern}:${ip}`, limit, windowMs)) {
          send(429, { error: 'Too many requests. Try again later.' })
          return true
        }
      }

      let body = {}
      if (isMutation) {
        const contentType = String(req.headers['content-type'] || '')
        const contentLength = Number(req.headers['content-length'] || 0)
        if (contentLength > 0 || req.headers['transfer-encoding']) {
          if (!contentType.includes('application/json')) {
            send(415, { error: 'Content-Type must be application/json.' })
            return true
          }
          const maxBytes = options.maxBody || 1024 * 1024
          const raw = await readBody(req, maxBytes)
          if (raw.length) {
            try {
              body = JSON.parse(raw.toString('utf8'))
            } catch {
              send(400, { error: 'Request body must be valid JSON.' })
              return true
            }
            if (!body || typeof body !== 'object' || Array.isArray(body)) {
              send(400, { error: 'Request body must be a JSON object.' })
              return true
            }
          }
        }
      }

      const user = getSessionUser(db, req)
      const ctx = {
        db,
        req,
        res,
        params,
        query: Object.fromEntries(url.searchParams.entries()),
        body,
        user,
        ip,
        config: runtimeConfig,
      }

      const result = (await matched.handler(ctx)) || {}
      const status = result.status || 200
      if (result.raw !== undefined) {
        res.writeHead(status, result.headers || {})
        res.end(result.raw)
        return true
      }
      if (status === 204) {
        res.writeHead(204, result.headers || {})
        res.end()
        return true
      }
      send(status, result.body === undefined ? {} : result.body, result.headers || {})
      return true
    } catch (error) {
      if (error instanceof HttpError) {
        send(error.status, { error: error.message, ...(error.details ? { details: error.details } : {}) })
        return true
      }
      console.error('[api] unhandled error:', error)
      send(500, { error: 'An unexpected server error occurred.' })
      return true
    }
  }

  return {
    get: (pattern, handler, options) => add('GET', pattern, handler, options),
    post: (pattern, handler, options) => add('POST', pattern, handler, options),
    put: (pattern, handler, options) => add('PUT', pattern, handler, options),
    patch: (pattern, handler, options) => add('PATCH', pattern, handler, options),
    delete: (pattern, handler, options) => add('DELETE', pattern, handler, options),
    handle,
  }
}
