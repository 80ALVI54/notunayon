import { config } from './config.js'
import { getSessionUser, rateLimit, rateLimitStatus } from './auth.js'
import { HttpError } from './errors.js'
import { logSecurityEvent } from './security.js'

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

export function clientIp(req, runtimeConfig = config) {
  if (runtimeConfig.trustProxy !== false) {
    const forwarded = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim()
    if (forwarded) return forwarded.slice(0, 100)
  }
  return String(req.socket.remoteAddress || 'unknown').slice(0, 100)
}

// Drop prototype-polluting keys from parsed JSON before any handler reads it.
export function sanitizeValue(value, depth = 0) {
  if (depth > 8 || value === null || typeof value !== 'object') return value
  if (Array.isArray(value)) return value.slice(0, 500).map((item) => sanitizeValue(item, depth + 1))
  const clean = {}
  for (const key of Object.keys(value)) {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue
    clean[key] = sanitizeValue(value[key], depth + 1)
  }
  return clean
}

function hostAllowed(origin, req, runtimeConfig) {
  let originHost = ''
  try {
    originHost = new URL(origin).host
  } catch {
    return false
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
  return allowedHosts.has(originHost) || isTrustedDevPreview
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

    const ip = clientIp(req, runtimeConfig)
    const method = req.method === 'HEAD' ? 'GET' : req.method
    const isMutation = !['GET', 'HEAD', 'OPTIONS'].includes(method)
    const httpsRequest =
      Boolean(req.socket.encrypted) || String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim() === 'https'

    const send = (status, payload, headers = {}) => {
      const body = payload === undefined ? '' : JSON.stringify(payload)
      const base = {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Length': Buffer.byteLength(body),
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'DENY',
        'Referrer-Policy': 'strict-origin-when-cross-origin',
        'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
        'Cross-Origin-Resource-Policy': 'same-origin',
      }
      if (runtimeConfig.isProduction && httpsRequest) {
        base['Strict-Transport-Security'] = 'max-age=31536000; includeSubDomains'
      }
      res.writeHead(status, { ...base, ...headers })
      res.end(body)
    }

    const limitHit = (key, limit, windowMs) => {
      const result = rateLimitStatus(key, limit, windowMs)
      if (!result.allowed) {
        if (result.justBlocked) {
          logSecurityEvent(db, {
            type: 'rate_limit.hit',
            severity: 'warning',
            ip,
            method,
            path: pathname,
            details: `limit=${limit} windowMs=${windowMs}`,
          })
        }
        return result
      }
      return null
    }

    try {
      if (pathname.length > 500 || req.url.length > 2048) {
        send(400, { error: 'Request URL is too long.' })
        return true
      }

      // Global API rate limit (per client IP).
      const globalLimit = limitHit(`api:${ip}`, 1200, 60 * 1000)
      if (globalLimit) {
        send(429, { error: 'Too many requests. Try again later.' }, { 'Retry-After': String(globalLimit.retryAfterSeconds) })
        return true
      }

      if (method === 'OPTIONS') {
        send(204, undefined)
        return true
      }

      // Same-origin check for cookie-authenticated mutations.
      if (isMutation) {
        const origin = req.headers.origin
        const fetchSite = String(req.headers['sec-fetch-site'] || '').toLowerCase()
        if (fetchSite === 'cross-site') {
          logSecurityEvent(db, { type: 'suspicious.cross_site', severity: 'warning', ip, method, path: pathname })
          send(403, { error: 'Request origin is not allowed.' })
          return true
        }
        if (origin !== undefined && (origin === 'null' || !hostAllowed(origin, req, runtimeConfig))) {
          logSecurityEvent(db, {
            type: 'suspicious.origin_rejected',
            severity: 'warning',
            ip,
            method,
            path: pathname,
            details: `origin=${String(origin).slice(0, 120)}`,
          })
          send(403, { error: 'Request origin is not allowed.' })
          return true
        }
        if (origin === undefined && req.headers.referer) {
          let refererOrigin = ''
          try {
            refererOrigin = new URL(String(req.headers.referer)).origin
          } catch {
            refererOrigin = ''
          }
          if (!refererOrigin || !hostAllowed(refererOrigin, req, runtimeConfig)) {
            logSecurityEvent(db, {
              type: 'suspicious.origin_rejected',
              severity: 'warning',
              ip,
              method,
              path: pathname,
              details: 'bad referer',
            })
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
        try {
          route.names.forEach((name, index) => {
            params[name] = decodeURIComponent(match[index + 1])
          })
        } catch {
          send(400, { error: 'Request path is not valid.' })
          return true
        }
        break
      }

      if (!matched) {
        send(404, { error: 'API endpoint not found.' })
        return true
      }

      const { options } = matched
      if (options.rateLimit) {
        const { limit, windowMs } = options.rateLimit
        const routeLimit = limitHit(`route:${matched.pattern}:${ip}`, limit, windowMs)
        if (routeLimit) {
          send(429, { error: 'Too many requests. Try again later.' }, { 'Retry-After': String(routeLimit.retryAfterSeconds) })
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
            body = sanitizeValue(body)
          }
        }
      }

      const user = getSessionUser(db, req)

      if (options.userRateLimit) {
        const identity = user ? `user:${user.id}` : `ip:${ip}`
        const { limit, windowMs } = options.userRateLimit
        const userLimit = limitHit(`user:${matched.pattern}:${identity}`, limit, windowMs)
        if (userLimit) {
          send(429, { error: 'Too many requests. Please slow down and try again later.' }, { 'Retry-After': String(userLimit.retryAfterSeconds) })
          return true
        }
      }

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
        if (error.status === 401 || error.status === 403 || error.status === 429) {
          logSecurityEvent(db, {
            type: error.status === 401 ? 'api.unauthorized' : error.status === 403 ? 'api.forbidden' : 'api.rate_limited',
            severity: 'warning',
            ip,
            method,
            path: pathname,
            details: error.message,
          })
        }
        send(error.status, { error: error.message, ...(error.details ? { details: error.details } : {}) })
        return true
      }
      console.error('[api] unhandled error:', error)
      logSecurityEvent(db, {
        type: 'api.error',
        severity: 'critical',
        ip,
        method,
        path: pathname,
        details: String(error && error.message ? error.message : error).slice(0, 500),
      })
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

export { rateLimit }
